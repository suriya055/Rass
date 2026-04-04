const Campaign = require('../models/Campaign');
const { success, error, paginated } = require('../utils/response');
const Lead = require('../models/Lead');
const WhatsAppUser = require('../models/WhatsAppUser');
const { runCampaign } = require('../services/campaign.service');
const { sendTemplateMessage } = require('../services/whatsapp.service');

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

exports.create = async (req, res) => {
  try {
    const { name, templateName, languageCode, variables, audience } = req.body;
    if (!name || !templateName) return error(res, 'Name and templateName are required.', 400);

    const campaign = await Campaign.create({
      name,
      type: 'template',
      templateName,
      languageCode: languageCode || 'en',
      variables: normalizeVariables(variables),
      audience,
      consentOnly: true,
      createdBy: req.staff?._id,
      status: 'pending' // Initial status
    });

    // Fire and forget - background execution
    runCampaign(campaign._id);

    return success(res, { campaign }, 'Campaign started in background.', 201);
  } catch (err) {
    return error(res, 'Failed to start campaign.', 500);
  }
};

exports.audienceCount = async (req, res) => {
  try {
    const { status, course, source } = req.query;
    const leadFilter = buildLeadFilter({ status, course, source });
    const leads = await Lead.find(leadFilter).select('phone').lean();
    const phones = Array.from(new Set(leads.map((l) => l.phone).filter(Boolean)));

    const users = await WhatsAppUser.find({
      phone: { $in: phones },
      isBlocked: { $ne: true },
      consentStatus: 'opted_in',
    }).select('phone').lean();

    return success(res, { count: users.length });
  } catch (err) {
    return error(res, 'Failed to compute audience.', 500);
  }
};

/**
 * Send a single template message to a test number (no campaign record).
 * POST /api/campaigns/test-send
 */
exports.testSend = async (req, res) => {
  try {
    const { testPhone, templateName, languageCode, variables, sampleLead } = req.body || {};
    if (!testPhone) return error(res, 'testPhone is required.', 400);
    if (!templateName) return error(res, 'templateName is required.', 400);

    const phone = String(testPhone).trim().replace(/^\+/, '');
    if (!/^\d{8,16}$/.test(phone)) return error(res, 'testPhone must be digits only (8–16 digits).', 400);

    const lead = sampleLead && typeof sampleLead === 'object' ? sampleLead : {};
    const params = buildBodyParameters(lead, variables);

    await sendTemplateMessage(phone, String(templateName).trim(), String(languageCode || 'en').trim() || 'en', params);
    return success(res, { params }, `✅ Test message sent to ${testPhone}`);
  } catch (err) {
    const msg = err.response?.data?.error?.message || err.response?.data?.message || err.message;
    return error(res, `Failed to send test message: ${msg}`, 400);
  }
};

exports.list = async (req, res) => {
  try {
    const { page = 1, limit = 10 } = req.query;
    const total = await Campaign.countDocuments();
    const campaigns = await Campaign.find()
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(Number(limit))
      .populate('createdBy', 'name');

    return paginated(res, campaigns, total, page, Number(limit));
  } catch (err) {
    return error(res, 'Failed to fetch campaign history.', 500);
  }
};

exports.getById = async (req, res) => {
  try {
    const campaign = await Campaign.findById(req.params.id)
      .populate('createdBy', 'name')
      .populate('results.leadId', 'name phone');
    if (!campaign) return error(res, 'Campaign not found.', 404);
    return success(res, { campaign });
  } catch (err) {
    return error(res, 'Failed to fetch campaign details.', 500);
  }
};
