const Campaign = require('../models/Campaign');
const Lead = require('../models/Lead');
const WhatsAppUser = require('../models/WhatsAppUser');
const { sendTextMessage, sendTemplateMessage } = require('./whatsapp.service');
const { getConfig } = require('./config.service');

const buildLeadFilter = (audience) => {
  const filter = {};
  if (audience?.status) filter.status = audience.status;
  if (audience?.course) filter.courseInterest = new RegExp(audience.course, 'i');
  if (audience?.source) filter.source = audience.source;
  return filter;
};

const normalizeVariables = (vars) => {
  if (!vars) return [];
  if (Array.isArray(vars)) return vars;
  if (typeof vars === 'object') {
    return Object.entries(vars).map(([index, v]) => ({
      index: Number(index),
      ...(typeof v === 'string' ? { kind: 'field', value: v } : v),
    }));
  }
  return [];
};

const buildBodyParameters = (lead, variables) => {
  const vars = normalizeVariables(variables)
    .filter((v) => Number.isFinite(Number(v.index)))
    .sort((a, b) => Number(a.index) - Number(b.index));

  return vars.map((v) => {
    if (v.kind === 'text') return String(v.value ?? v.text ?? '');
    const field = String(v.value ?? v.field ?? '').trim();
    if (!field) return '';
    const key = field.replace(/^lead\./i, '');
    return String(lead?.[key] ?? '');
  });
};

/**
 * Execute a campaign in the background
 */
const runCampaign = async (campaignId) => {
  const campaign = await Campaign.findById(campaignId).populate('createdBy', 'name');
  if (!campaign) return;

  const cfg = await getConfig();

  // 1. Build Query from Audience Filters
  const leadFilter = buildLeadFilter(campaign.audience);
  const leads = await Lead.find(leadFilter).lean();

  // 2. Enforce eligibility: opted-in and not blocked (canonical WhatsAppUser)
  const phones = Array.from(new Set(leads.map((l) => l.phone).filter(Boolean)));
  const userQuery = {
    phone: { $in: phones },
    isBlocked: { $ne: true },
  };
  if (campaign.consentOnly !== false) userQuery.consentStatus = 'opted_in';

  const eligibleUsers = await WhatsAppUser.find(userQuery).select('phone').lean();
  const eligibleSet = new Set(eligibleUsers.map((u) => u.phone));

  const eligibleLeads = leads.filter((l) => eligibleSet.has(l.phone));

  await Campaign.findByIdAndUpdate(campaignId, {
    $set: {
      totalRecipients: eligibleLeads.length,
      status: eligibleLeads.length ? 'sending' : 'failed',
      startedAt: new Date(),
      errorMessage: eligibleLeads.length ? '' : 'No eligible opted-in recipients.',
    },
  });

  if (!eligibleLeads.length) return;

  // 3. Safe-Send Loop with Delay + fail-fast
  let failures = 0;
  const failFast = Number(cfg.campaignFailFastThreshold ?? 20);
  const delayMs = Math.max(0, Number(cfg.campaignSendDelayMs ?? 750));

  for (const lead of eligibleLeads) {
    const phone = lead.phone;
    
    try {
      if (campaign.type === 'template') {
        const templateName = campaign.templateName || '';
        const lang = campaign.languageCode || 'en';
        const bodyParams = buildBodyParameters(lead, campaign.variables);
        if (!templateName) throw new Error('Campaign templateName is missing.');
        await sendTemplateMessage(phone, templateName, lang, bodyParams);
      } else {
        const personalizedMessage = String(campaign.messageTemplate || '').replace(/\{\{name\}\}/gi, lead.name || '');
        await sendTextMessage(phone, personalizedMessage);
      }
      
      // Update Campaign stats
      await Campaign.findByIdAndUpdate(campaignId, {
        $inc: { successCount: 1 },
        $push: {
          results: {
            leadId: lead._id,
            phone,
            status: 'sent',
            sentAt: new Date()
          }
        }
      });
    } catch (err) {
      failures += 1;
      await Campaign.findByIdAndUpdate(campaignId, {
        $inc: { failCount: 1 },
        $push: {
          results: {
            leadId: lead._id,
            phone,
            status: 'failed',
            error: err.response?.data?.error?.message || err.response?.data?.message || err.message,
            sentAt: new Date()
          }
        }
      });

      if (failFast > 0 && failures >= failFast) {
        await Campaign.findByIdAndUpdate(campaignId, {
          $set: { status: 'failed', finishedAt: new Date(), errorMessage: `Stopped after ${failures} failures (fail-fast).` },
        });
        return;
      }
    }

    if (delayMs) await new Promise((r) => setTimeout(r, delayMs));
  }

  // 4. Complete
  await Campaign.findByIdAndUpdate(campaignId, { $set: { status: 'completed', finishedAt: new Date() } });
};

const recoverStuckCampaigns = async () => {
  const cutoff = new Date(Date.now() - 30 * 60 * 1000);
  await Campaign.updateMany(
    { status: 'sending', updatedAt: { $lt: cutoff } },
    { $set: { status: 'failed', finishedAt: new Date(), errorMessage: 'Campaign marked failed after being stuck in sending.' } }
  );
};

module.exports = { runCampaign, recoverStuckCampaigns };
