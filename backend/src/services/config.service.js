/**
 * config.service.js
 * ------------------
 * Single source of truth for all runtime configuration.
 * Reads from MongoDB Settings first; falls back to process.env.
 *
 * Usage:
 *   const { getConfig } = require('./config.service');
 *   const cfg = await getConfig();
 *   cfg.smtpHost  // from DB or .env
 */

const Settings = require('../models/Settings');

let _cache = null;
let _cacheAt = null;
const CACHE_TTL = 60 * 1000; // 1 minute

/**
 * Load settings from DB (with 1-minute in-memory cache).
 * Always falls back to .env if DB value is empty.
 */
const getConfig = async () => {
  const now = Date.now();
  if (_cache && _cacheAt && now - _cacheAt < CACHE_TTL) return _cache;

  let s = {};
  try {
    s = (await Settings.findOne().lean()) || {};
  } catch {
    // DB not ready yet — use .env only
  }

  const e = process.env;

  _cache = {
    /* ── College ── */
    collegeName:      s.collegeName     || e.COLLEGE_NAME    || 'Your College',
    botName:          s.botName         || e.BOT_NAME        || 'CollegeAssist',
    primaryLanguage:  s.primaryLanguage || e.PRIMARY_LANGUAGE|| 'English',
    contactNumber:    s.contactNumber   || e.CONTACT_NUMBER  || '',
    brandingTone:     s.brandingTone    || e.BRANDING_TONE   || 'friendly',
    officeHours:      s.officeHours     || e.OFFICE_HOURS    || 'Mon-Sat, 9:00 AM - 5:00 PM',
    websiteUrl:       s.websiteUrl      || e.WEBSITE_URL     || '',
    admissionsUrl:    s.admissionsUrl   || e.ADMISSIONS_URL  || '',
    emailAddress:     s.emailAddress    || '',
    address:          s.address         || '',

    /* ── Bot Behaviour ── */
    botEnabled:            s.botEnabled            ?? true,
    leadCollectionEnabled: s.leadCollectionEnabled ?? true,
    feedbackEnabled:       s.feedbackEnabled       ?? true,
    offHoursMessage:  s.offHoursMessage  || 'Our office is currently closed. 🙏',
    greetingMessage:  s.greetingMessage  || 'Welcome! 👋 How can I help you?',
    fallbackMessage:  s.fallbackMessage  || 'I don\'t have that information. Please contact our office.',
    maxResponseLength: s.maxResponseLength || 500,
    responseLanguage:  s.responseLanguage  || 'auto',
    enableTypingDelay: s.enableTypingDelay ?? true,
    systemPromptOverride: s.systemPromptOverride || '',

    /* ── Office Hours Enforcement ── */
    enforceOfficeHours: s.enforceOfficeHours ?? (e.ENFORCE_OFFICE_HOURS ? e.ENFORCE_OFFICE_HOURS === 'true' : true),
    officeTimezone: s.officeTimezone || e.OFFICE_TIMEZONE || 'Asia/Kolkata',
    officeOpenTime: s.officeOpenTime || e.OFFICE_OPEN_TIME || '09:00',
    officeCloseTime: s.officeCloseTime || e.OFFICE_CLOSE_TIME || '17:00',
    officeOpenDays: Array.isArray(s.officeOpenDays) && s.officeOpenDays.length
      ? s.officeOpenDays
      : (e.OFFICE_OPEN_DAYS ? e.OFFICE_OPEN_DAYS.split(',').map((d) => d.trim().toUpperCase()).filter(Boolean) : ['MON','TUE','WED','THU','FRI','SAT']),

    /* ── SMTP ── */
    smtpHost:   s.smtpHost   || e.SMTP_HOST  || '',
    smtpPort:   s.smtpPort   || Number(e.SMTP_PORT) || 587,
    smtpUser:   s.smtpUser   || e.SMTP_USER  || '',
    smtpPass:   s.smtpPass   || e.SMTP_PASS  || '',
    emailFrom:  s.emailFrom  || e.EMAIL_FROM || '',
    smtpSecure: s.smtpSecure ?? false,

    /* ── Meta WhatsApp ── */
    metaPhoneNumberId:      s.metaPhoneNumberId      || e.META_PHONE_NUMBER_ID      || '',
    metaAccessToken:        s.metaAccessToken        || e.META_ACCESS_TOKEN         || '',
    metaDisplayPhoneNumber: s.metaDisplayPhoneNumber || e.META_DISPLAY_PHONE_NUMBER || '',
    metaWebhookVerifyToken: s.metaWebhookVerifyToken || e.META_WEBHOOK_VERIFY_TOKEN || '',
    metaAppSecret:          s.metaAppSecret          || e.META_APP_SECRET           || '',
    metaApiVersion:         s.metaApiVersion         || e.META_API_VERSION          || 'v19.0',

    /* ── Campaigns ── */
    campaignSendDelayMs: Number(s.campaignSendDelayMs ?? e.CAMPAIGN_SEND_DELAY_MS ?? 750),
    campaignFailFastThreshold: Number(s.campaignFailFastThreshold ?? e.CAMPAIGN_FAIL_FAST_THRESHOLD ?? 20),

    /* ── Gemini AI ── */
    geminiApiKey:    s.geminiApiKey    || e.GEMINI_API_KEY    || '',
    geminiChatModel: s.geminiChatModel || e.GEMINI_CHAT_MODEL || 'gemini-2.5-flash',
    geminiEmbedModel:s.geminiEmbedModel|| e.GEMINI_EMBED_MODEL|| 'gemini-embedding-001',
    geminiTemperature: s.geminiTemperature ?? 0.7,

    /* ── ChromaDB ── */
    chromaUrl:        s.chromaUrl        || e.CHROMA_URL        || 'http://localhost:8000',
    chromaCollection: s.chromaCollection || e.CHROMA_COLLECTION || 'college_kb',
  };

  _cacheAt = now;
  return _cache;
};

/** Force-clear the cache (call after saving settings) */
const clearConfigCache = () => {
  _cache = null;
  _cacheAt = null;
};

module.exports = { getConfig, clearConfigCache };
