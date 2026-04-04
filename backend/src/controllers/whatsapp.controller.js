const WhatsAppUser = require('../models/WhatsAppUser');
const Chat = require('../models/Chat');
const Lead = require('../models/Lead');
const Settings = require('../models/Settings');
const { sendTextMessage, markAsRead } = require('../services/whatsapp.service');
const { generateUserResponse } = require('../services/ai.service');
const { detectIntent, shouldCollectLead, isHumanHandoffRequest } = require('../utils/intentDetector');
const { getIo } = require('../config/socket');
const { getConfig } = require('../services/config.service');
const { isWithinOfficeHours } = require('../utils/officeHours');

/**
 * META WEBHOOK VERIFICATION
 * GET /api/whatsapp/webhook
 */
exports.verifyWebhook = async (req, res) => {
  const mode = req.query['hub.mode'];
  const token = req.query['hub.verify_token'];
  const challenge = req.query['hub.challenge'];

  const cfg = await getConfig();
  const expected = cfg.metaWebhookVerifyToken || process.env.META_WEBHOOK_VERIFY_TOKEN;

  if (mode === 'subscribe' && expected && token === expected) {
    console.log('✅ WhatsApp webhook verified');
    return res.status(200).send(challenge);
  }
  return res.sendStatus(403);
};

/**
 * INCOMING MESSAGE HANDLER
 * POST /api/whatsapp/webhook
 */
exports.handleWebhook = async (req, res) => {
  // Always respond 200 immediately (WhatsApp requires <5s)
  res.sendStatus(200);

  try {
    const body = req.body;
    if (body.object !== 'whatsapp_business_account') return;

    // Update connectivity diagnostics
    Settings.findOneAndUpdate({}, { $set: { lastWebhookAt: new Date() } }).catch(() => {});

    const entry = body.entry?.[0];
    const changes = entry?.changes?.[0];
    const value = changes?.value;
    const messages = value?.messages;
    if (!messages?.length) return;

    const message = messages[0];
    if (message.type !== 'text') return; // Only handle text for now

    const phone = message.from;
    const text = message.text?.body?.trim();
    const waMessageId = message.id;
    const displayName = value?.contacts?.[0]?.profile?.name || phone;

    if (!text) return;

    await markAsRead(waMessageId);
    await processMessage(phone, text, waMessageId, displayName);
  } catch (err) {
    console.error('❌ Webhook processing error:', err.message);
  }
};

/**
 * Core message processing engine
 */
async function processMessage(phone, text, waMessageId, displayName) {
  const settings = await Settings.findOne().lean();
  if (!settings?.botEnabled) return;

  // Idempotency: ignore duplicate message deliveries from Meta
  if (waMessageId) {
    const existing = await Chat.findOne({ phone, 'messages.waMessageId': waMessageId }).select('_id').lean();
    if (existing) return;
  }

  // Get or create WhatsApp user
  let waUser = await WhatsAppUser.findOne({ phone });
  if (!waUser) {
    waUser = await WhatsAppUser.create({ phone, displayName });
  } else {
    waUser.lastSeen = new Date();
    waUser.totalMessages += 1;
    if (!waUser.displayName && displayName !== phone) waUser.displayName = displayName;
    await waUser.save();
  }

  // Blocked users get no response
  if (waUser.isBlocked) return;

  // Get or create chat
  let chat = await Chat.findOne({ phone });
  if (!chat) chat = await Chat.create({ phone, messages: [] });

  // Save user message
  chat.messages.push({ role: 'user', content: text, waMessageId });
  chat.unreadCount += 1;
  await chat.save();
  emitChatUpdate(chat, phone, text, null, 'user');
  const io = getIo();
  if (io) io.emit('new_message', { phone, displayName });

  // Consent keywords (strict opt-in/opt-out) - always handled even during takeover
  const lower = text.trim().toLowerCase();
  const isOptOut = ['stop', 'unsubscribe', 'cancel'].includes(lower);
  const isOptIn = ['start', 'subscribe'].includes(lower);

  if (isOptOut || isOptIn) {
    const now = new Date();
    if (isOptOut) {
      waUser.consentStatus = 'opted_out';
      waUser.optedOutAt = now;
      waUser.optedOutReason = 'keyword';
      waUser.consentUpdatedAt = now;
      waUser.consentUpdatedBy = null;
      waUser.sessionState = 'idle';
      waUser.leadTemp = {};
      await waUser.save();
      await Lead.updateMany(
        { phone },
        { $set: { consentStatus: 'opted_out', optedOutAt: now, consentUpdatedAt: now, consentUpdatedBy: null } }
      );

      const reply = `✅ You have been opted out. You will not receive WhatsApp broadcasts from us.\n\nReply *START* anytime to opt back in.`;
      await sendTextMessage(phone, reply);
      chat.messages.push({ role: 'assistant', content: reply });
      await chat.save();
      emitChatUpdate(chat, phone, text, reply, 'assistant');
      return;
    }

    waUser.consentStatus = 'opted_in';
    waUser.optedInAt = now;
    waUser.optedInSource = 'whatsapp';
    waUser.optedOutAt = null;
    waUser.optedOutReason = null;
    waUser.consentUpdatedAt = now;
    waUser.consentUpdatedBy = null;
    await waUser.save();
    await Lead.updateMany(
      { phone },
      { $set: { consentStatus: 'opted_in', optedInAt: now, optedOutAt: null, consentUpdatedAt: now, consentUpdatedBy: null } }
    );

    const reply = `✅ You are opted in. You may receive WhatsApp updates from us.\n\nYou can reply *STOP* anytime to opt out.`;
    await sendTextMessage(phone, reply);
    chat.messages.push({ role: 'assistant', content: reply });
    await chat.save();
    emitChatUpdate(chat, phone, text, reply, 'assistant');
    return;
  }

  // Human takeover mode: only save and notify admin
  if (chat.humanTakeover) {
    return;
  }

  // Office-hours enforcement (pilot): outside hours, reply with offHoursMessage and skip AI/RAG/lead logic
  if ((settings.enforceOfficeHours ?? true) && !isWithinOfficeHours(settings)) {
    const offHoursReply =
      settings.offHoursMessage ||
      'Our office is currently closed. We will get back to you during office hours. 🙏';
    await sendTextMessage(phone, offHoursReply);
    chat.messages.push({ role: 'assistant', content: offHoursReply });
    await chat.save();
    emitChatUpdate(chat, phone, text, offHoursReply, 'assistant');
    return;
  }

  let reply = null;

  // ─── LEAD COLLECTION STATE MACHINE ───────────────────────────────
  if (waUser.sessionState === 'awaiting_lead_consent') {
    const lower = text.toLowerCase();
    if (lower.includes('yes') || lower.includes('y') || lower === '1') {
      waUser.sessionState = 'awaiting_lead_name';
      await waUser.save();
      reply = `Great! Let me get your details. 😊\n\nFirst, what's your *full name*?`;
    } else {
      waUser.sessionState = 'idle';
      await waUser.save();
      reply = `No problem! 👍 Feel free to ask if you need anything else.`;
    }
  } else if (waUser.sessionState === 'awaiting_lead_name') {
    waUser.leadTemp = { name: text };
    waUser.sessionState = 'awaiting_lead_phone';
    await waUser.save();
    reply = `Thanks, *${text}*! 📱 Could you please share your *phone number* (or we'll use your WhatsApp number)?`;
  } else if (waUser.sessionState === 'awaiting_lead_phone') {
    const parsedPhone = text.toLowerCase().includes('same') ? phone : text.replace(/\D/g, '');
    waUser.leadTemp = { ...waUser.leadTemp, phone: parsedPhone || phone };
    waUser.sessionState = 'awaiting_lead_course';
    await waUser.save();
    reply = `Almost done! 📚 Which *course* are you interested in? (e.g., B.Tech CSE, MBA, BCA...)`;
  } else if (waUser.sessionState === 'awaiting_lead_course') {
    const lead = await Lead.create({
      name: waUser.leadTemp.name,
      phone: waUser.leadTemp.phone || phone,
      courseInterest: text,
      source: 'whatsapp',
      status: 'new',
    });
    waUser.sessionState = 'idle';
    waUser.leadTemp = {};
    waUser.leadCollected = true;
    await waUser.save();

    // Notify admin dashboard
    const io = getIo();
    if (io) io.emit('new_lead', { lead });

    reply = `✅ *Thank you!* Our admissions team will contact you shortly with detailed information about *${text}*.\n\n📞 You can also call us at ${settings.contactNumber || 'our office'}.\n\nIs there anything else I can help you with?`;
  }

  // ─── NORMAL AI FLOW ───────────────────────────────────────────────
  if (!reply) {
    // Human handoff check
    if (isHumanHandoffRequest(text)) {
      chat.humanTakeover = true;
      await chat.save();
      const io = getIo();
      if (io) io.emit('handoff_requested', { phone, displayName });
      reply = `I'm connecting you with our office team now. Please wait a moment. 🙏\n\nIf it's urgent, you can call us at *${settings.contactNumber || 'our office'}*.`;
      await sendTextMessage(phone, reply);
      chat.messages.push({ role: 'assistant', content: reply });
      await chat.save();
      emitChatUpdate(chat, phone, text, reply, 'assistant');
      return;
    }

    // Detect intent
    const intent = detectIntent(text);

    // Generate AI response
    const recentHistory = chat.messages.slice(-10);
    reply = await generateUserResponse(text, recentHistory);

    // Lead collection trigger
    if (
      settings.leadCollectionEnabled &&
      shouldCollectLead(intent) &&
      !waUser.leadCollected &&
      waUser.sessionState === 'idle'
    ) {
      reply += `\n\n👉 Would you like our team to contact you with more details? (Reply *YES* or *NO*)`;
      waUser.sessionState = 'awaiting_lead_consent';
      await waUser.save();
    }

    // Feedback prompt (occasional)
    if (settings.feedbackEnabled && Math.random() < 0.1) {
      reply += `\n\n⭐ Was this helpful?`;
    }
  }

  // Send reply
  await sendTextMessage(phone, reply);

  // Save bot reply
  chat.messages.push({ role: 'assistant', content: reply });
  await chat.save();

  emitChatUpdate(chat, phone, text, reply, 'assistant');
}

/**
 * Emit chat update via Socket.io to the admin dashboard
 */
function emitChatUpdate(chat, phone, userMsg, botReply, lastRole) {
  const io = getIo();
  if (io) {
    io.emit('chat_update', {
      phone,
      lastMessage: lastRole === 'user' ? userMsg : botReply,
      lastRole,
      humanTakeover: chat.humanTakeover,
      isFlagged: chat.isFlagged,
      unreadCount: chat.unreadCount,
      lastActivity: chat.lastActivity,
    });
  }
}
