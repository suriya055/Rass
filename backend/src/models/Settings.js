const mongoose = require('mongoose');

const SettingsSchema = new mongoose.Schema(
  {
    /* ── College Identity ────────────────────────── */
    collegeName:    { type: String, default: 'Your College' },
    botName:        { type: String, default: 'CollegeAssist' },
    primaryLanguage:{ type: String, default: 'English' },
    contactNumber:  { type: String, default: '' },
    brandingTone:   { type: String, enum: ['formal','friendly'], default: 'friendly' },
    officeHours:    { type: String, default: 'Mon-Sat, 9:00 AM - 5:00 PM' },
    websiteUrl:     { type: String, default: '' },
    admissionsUrl:  { type: String, default: '' },
    logoUrl:        { type: String, default: '' },
    address:        { type: String, default: '' },
    emailAddress:   { type: String, default: '' },

    /* ── Bot Behaviour ───────────────────────────── */
    botEnabled:            { type: Boolean, default: true },
    leadCollectionEnabled: { type: Boolean, default: true },
    feedbackEnabled:       { type: Boolean, default: true },
    offHoursMessage: {
      type: String,
      default: 'Our office is currently closed. We will get back to you during office hours. 🙏',
    },
    greetingMessage: {
      type: String,
      default: 'Welcome! 👋 I am your college assistant. How can I help you today?',
    },
    fallbackMessage: {
      type: String,
      default: 'I don\'t have that information right now. Please contact our office directly.',
    },
    maxResponseLength: { type: Number, default: 500 },
    responseLanguage:  { type: String, default: 'auto' }, // auto | English | Tamil | etc.
    enableTypingDelay: { type: Boolean, default: true },

    /* ── Office Hours Enforcement ───────────────── */
    enforceOfficeHours: { type: Boolean, default: true },
    officeTimezone: { type: String, default: 'Asia/Kolkata' },
    officeOpenTime: { type: String, default: '09:00' },  // HH:mm
    officeCloseTime:{ type: String, default: '17:00' },  // HH:mm
    officeOpenDays: {
      type: [String],
      default: ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'],
    },

    /* ── SMTP / Email ────────────────────────────── */
    smtpHost:     { type: String, default: '' },
    smtpPort:     { type: Number, default: 587 },
    smtpUser:     { type: String, default: '' },
    smtpPass:     { type: String, default: '' }, // stored as-is (not hashed)
    emailFrom:    { type: String, default: '' },
    smtpSecure:   { type: Boolean, default: false },

    /* ── WhatsApp / Meta Cloud API ───────────────── */
    metaPhoneNumberId:      { type: String, default: '' },
    metaAccessToken:        { type: String, default: '' }, // sensitive
    metaDisplayPhoneNumber: { type: String, default: '' },
    metaWebhookVerifyToken: { type: String, default: '' },
    metaWebhookPublicUrl:   { type: String, default: '' },
    lastWebhookAt:          { type: Date },
    metaAppSecret:          { type: String, default: '' },
    metaApiVersion:         { type: String, default: 'v19.0' },

    /* ── Campaigns ───────────────────────────────── */
    campaignSendDelayMs: { type: Number, default: 750 },
    campaignFailFastThreshold: { type: Number, default: 20 },

    /* ── AI / Gemini ─────────────────────────────── */
    geminiApiKey:   { type: String, default: '' }, // sensitive
    geminiChatModel:{ type: String, default: 'gemini-2.5-flash' },
    geminiEmbedModel:{ type: String, default: 'gemini-embedding-001' },
    geminiTemperature: { type: Number, default: 0.7 },
    systemPromptOverride: { type: String, default: '' }, // custom system prompt

    /* ── ChromaDB ────────────────────────────────── */
    chromaUrl:        { type: String, default: 'http://localhost:8000' },
    chromaCollection: { type: String, default: 'college_kb' },

    /* ── Bootstrap (one-time) ─────────────────────── */
    bootstrapCompletedAt: { type: Date },
    bootstrapCompletedBy: { type: String, default: '' },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Settings', SettingsSchema);
