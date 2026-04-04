const nodemailer = require('nodemailer');
const axios = require('axios');
const { GoogleGenerativeAI } = require('@google/generative-ai');
const Settings = require('../models/Settings');
const { success, error } = require('../utils/response');
const { clearConfigCache, getConfig } = require('../services/config.service');
const { generateQuickResponse } = require('../services/ai.service');
const { sendTextMessage } = require('../services/whatsapp.service');

const formatWhatsAppError = (raw) => {
  const msg = String(raw || '').trim();
  if (!msg) return 'Unknown error';

  const lower = msg.toLowerCase();
  if (lower.includes('session has expired') || lower.includes('expired')) {
    return `${msg}\n\nFix: Generate a new *permanent* WhatsApp Cloud API token in Meta (System User access token), then paste it into Settings → WhatsApp API → Access Token and Save.`;
  }
  if (lower.includes('invalid oauth access token') || lower.includes('invalid access token')) {
    return `${msg}\n\nFix: Re-check that the token matches the correct Meta app + WABA, and that it has WhatsApp permissions. Then save again.`;
  }
  if (lower.includes('unsupported get request') || lower.includes('unsupported post request')) {
    return `${msg}\n\nFix: Verify Phone Number ID and API Version in Settings → WhatsApp API.`;
  }
  return msg;
};

/* All fields that are allowed to be set via the API */
const ALL_FIELDS = [
  // College
  'collegeName','botName','primaryLanguage','contactNumber','brandingTone',
  'officeHours','websiteUrl','admissionsUrl','logoUrl','address','emailAddress',
  // Bot
  'botEnabled','leadCollectionEnabled','feedbackEnabled',
  'offHoursMessage','greetingMessage','fallbackMessage',
  'maxResponseLength','responseLanguage','enableTypingDelay','systemPromptOverride',
  // Office hours enforcement
  'enforceOfficeHours','officeTimezone','officeOpenTime','officeCloseTime','officeOpenDays',
  // SMTP
  'smtpHost','smtpPort','smtpUser','smtpPass','emailFrom','smtpSecure',
  // Meta WhatsApp
  'metaPhoneNumberId','metaAccessToken','metaDisplayPhoneNumber','metaWebhookVerifyToken','metaWebhookPublicUrl','metaAppSecret','metaApiVersion','lastWebhookAt',
  // Campaigns
  'campaignSendDelayMs','campaignFailFastThreshold',
  // Gemini AI
  'geminiApiKey','geminiChatModel','geminiEmbedModel','geminiTemperature',
  // ChromaDB
  'chromaUrl','chromaCollection',
];

/* Mask sensitive fields when returning settings */
const maskSensitive = (s) => {
  if (!s) return s;
  const obj = s.toObject ? s.toObject() : { ...s };
  if (obj.smtpPass && obj.smtpPass.length > 4)
    obj.smtpPass = '••••' + obj.smtpPass.slice(-4);
  if (obj.metaAccessToken && obj.metaAccessToken.length > 8)
    obj.metaAccessToken = obj.metaAccessToken.slice(0, 6) + '••••••••' + obj.metaAccessToken.slice(-4);
  if (obj.geminiApiKey && obj.geminiApiKey.length > 8)
    obj.geminiApiKey = obj.geminiApiKey.slice(0, 8) + '••••••••';
  if (obj.metaAppSecret && obj.metaAppSecret.length > 4)
    obj.metaAppSecret = '••••' + obj.metaAppSecret.slice(-4);
  return obj;
};

/* ── GET /api/settings ─────────────────────────── */
exports.get = async (req, res) => {
  try {
    let settings = await Settings.findOne();
    if (!settings) {
      const cfg = process.env;
      settings = await Settings.create({
        collegeName:     cfg.COLLEGE_NAME     || 'Your College',
        botName:         cfg.BOT_NAME         || 'CollegeAssist',
        primaryLanguage: cfg.PRIMARY_LANGUAGE || 'English',
        contactNumber:   cfg.CONTACT_NUMBER   || '',
        brandingTone:    cfg.BRANDING_TONE    || 'friendly',
        officeHours:     cfg.OFFICE_HOURS     || 'Mon-Sat, 9:00 AM - 5:00 PM',
        // seed from .env on first run
        smtpHost:     cfg.SMTP_HOST  || '',
        smtpPort:     Number(cfg.SMTP_PORT) || 587,
        smtpUser:     cfg.SMTP_USER  || '',
        smtpPass:     cfg.SMTP_PASS  || '',
        emailFrom:    cfg.EMAIL_FROM || '',
        metaPhoneNumberId:      cfg.META_PHONE_NUMBER_ID      || '',
        metaAccessToken:        cfg.META_ACCESS_TOKEN         || '',
        metaDisplayPhoneNumber: cfg.META_DISPLAY_PHONE_NUMBER || '',
        metaWebhookVerifyToken: cfg.META_WEBHOOK_VERIFY_TOKEN || '',
        metaWebhookPublicUrl:   cfg.META_WEBHOOK_PUBLIC_URL  || '',
        metaAppSecret:          cfg.META_APP_SECRET           || '',
        geminiApiKey:    cfg.GEMINI_API_KEY    || '',
        geminiChatModel: cfg.GEMINI_CHAT_MODEL || 'gemini-2.5-flash',
        geminiEmbedModel:cfg.GEMINI_EMBED_MODEL|| 'gemini-embedding-001',
        chromaUrl:       cfg.CHROMA_URL        || 'http://localhost:8000',
        chromaCollection:cfg.CHROMA_COLLECTION || 'college_kb',
        enforceOfficeHours: cfg.ENFORCE_OFFICE_HOURS ? cfg.ENFORCE_OFFICE_HOURS === 'true' : true,
        officeTimezone: cfg.OFFICE_TIMEZONE || 'Asia/Kolkata',
        officeOpenTime: cfg.OFFICE_OPEN_TIME || '09:00',
        officeCloseTime: cfg.OFFICE_CLOSE_TIME || '17:00',
        officeOpenDays: cfg.OFFICE_OPEN_DAYS ? cfg.OFFICE_OPEN_DAYS.split(',').map((d) => d.trim().toUpperCase()).filter(Boolean) : ['MON','TUE','WED','THU','FRI','SAT'],
      });
    }
    return success(res, { settings: maskSensitive(settings) });
  } catch (err) {
    return error(res, 'Failed to fetch settings.', 500);
  }
};

/* ── PUT /api/settings ─────────────────────────── */
exports.update = async (req, res) => {
  try {
    const updates = {};
    ALL_FIELDS.forEach((f) => {
      if (req.body[f] !== undefined) updates[f] = req.body[f];
    });

    // Don't overwrite masked sensitive fields with bullet strings
    ['smtpPass','metaAccessToken','geminiApiKey','metaAppSecret'].forEach((f) => {
      if (updates[f] && updates[f].includes('••••')) delete updates[f];
    });

    const settings = await Settings.findOneAndUpdate(
      {}, { $set: updates }, { new: true, upsert: true }
    );

    clearConfigCache(); // Apply new config immediately

    return success(res, { settings: maskSensitive(settings) }, 'Settings saved successfully.');
  } catch (err) {
    return error(res, 'Failed to update settings.', 500);
  }
};

/* ── POST /api/settings/test/smtp ──────────────── */
exports.testSmtp = async (req, res) => {
  try {
    const cfg = await getConfig();
    const { smtpHost, smtpPort, smtpUser, smtpPass, emailFrom, smtpSecure } = cfg;

    if (!smtpHost || !smtpUser || !smtpPass)
      return error(res, 'SMTP not configured. Fill in all SMTP fields first.', 400);

    const transporter = nodemailer.createTransport({
      host: smtpHost, port: smtpPort, secure: smtpSecure,
      auth: { user: smtpUser, pass: smtpPass },
    });

    await transporter.verify();

    // Send a test email
    await transporter.sendMail({
      from: emailFrom || smtpUser,
      to: smtpUser,
      subject: 'RASS — SMTP Test Successful ✅',
      text: 'Your SMTP configuration is working correctly. RASS can send OTP emails.',
    });

    return success(res, {}, `✅ SMTP connected! Test email sent to ${smtpUser}`);
  } catch (err) {
    return error(res, `SMTP Error: ${err.message}`, 400);
  }
};

/* ── POST /api/settings/test/whatsapp ─────────── */
exports.testWhatsapp = async (req, res) => {
  try {
    const cfg = await getConfig();
    const { metaPhoneNumberId, metaAccessToken, metaApiVersion } = cfg;

    if (!metaPhoneNumberId || !metaAccessToken)
      return error(res, 'WhatsApp credentials not configured.', 400);

    const url = `https://graph.facebook.com/${metaApiVersion}/${metaPhoneNumberId}`;
    const { data } = await axios.get(url, {
      headers: { Authorization: `Bearer ${metaAccessToken}` },
    });

    const testNumber = String(req.body?.testNumber || '').trim();
    let sendAttempt = null;

    if (testNumber) {
      try {
        await sendTextMessage(testNumber.replace(/^\+/, ''), '✅ RASS WhatsApp test: connection is working.');
        sendAttempt = { ok: true };
      } catch (e) {
        const msg = e.response?.data?.error?.message || e.response?.data?.message || e.message;
        sendAttempt = { ok: false, error: msg };
      }
    }

    const baseMsg = `✅ WhatsApp connected! Number: ${data.display_phone_number || metaPhoneNumberId}`;
    const msg = testNumber
      ? (sendAttempt?.ok
        ? `${baseMsg}. Test message sent to ${testNumber}.`
        : `${baseMsg}. Could not send test message to ${testNumber}: ${sendAttempt?.error || 'Unknown error'}`)
      : baseMsg;

    return success(res, { phoneInfo: data, testSend: sendAttempt }, msg);
  } catch (err) {
    const msg = err.response?.data?.error?.message || err.message;
    return error(res, `WhatsApp Error: ${formatWhatsAppError(msg)}`, 400);
  }
};

/* ── POST /api/settings/test/gemini ───────────── */
exports.testGemini = async (req, res) => {
  try {
    const cfg = await getConfig();
    if (!cfg.geminiApiKey) return error(res, 'Gemini API key not configured.', 400);

    const text = await generateQuickResponse('Say "RASS system online" in one line.');

    return success(res, { response: text }, `✅ Gemini connected! Model: ${cfg.geminiChatModel}`);
  } catch (err) {
    return error(res, `Gemini Error: ${err.message}`, 400);
  }
};

/* ── POST /api/settings/test/chromadb ─────────── */
exports.testChromadb = async (req, res) => {
  try {
    const cfg = await getConfig();
    const { data } = await axios.get(`${cfg.chromaUrl}/api/v2/heartbeat`, { timeout: 5000 });
    return success(res, { heartbeat: data }, `✅ ChromaDB connected at ${cfg.chromaUrl}`);
  } catch (err) {
    return error(res, `ChromaDB Error: ${err.message}. Is ChromaDB running?`, 400);
  }
};
exports.disconnectBot = async (req, res) => {
  try {
    const settings = await Settings.findOne();
    if (!settings) return res.status(404).json({ message: 'Settings not found' });

    settings.metaPhoneNumberId = '';
    settings.metaAccessToken = '';
    settings.metaDisplayPhoneNumber = '';
    settings.metaWebhookVerifyToken = '';
    settings.metaAppSecret = '';
    settings.metaWebhookPublicUrl = '';
    settings.botEnabled = false;

    await settings.save();
    res.json({ status: 'success', message: 'WhatsApp bot disconnected and credentials cleared' });
  } catch (err) {
    res.status(500).json({ status: 'error', message: err.message });
  }
};
