const mongoose = require('mongoose');

const WhatsAppUserSchema = new mongoose.Schema(
  {
    phone: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    displayName: { type: String, trim: true },
    isBlocked: { type: Boolean, default: false },
    blockReason: { type: String },

    // Conversation state machine
    sessionState: {
      type: String,
      enum: [
        'idle',
        'awaiting_lead_consent',
        'awaiting_lead_name',
        'awaiting_lead_phone',
        'awaiting_lead_course',
      ],
      default: 'idle',
    },

    // Temporary storage during lead collection
    leadTemp: {
      name: String,
      phone: String,
      course: String,
    },

    leadCollected: { type: Boolean, default: false },
    totalMessages: { type: Number, default: 0 },
    lastSeen: { type: Date, default: Date.now },

    /* ── Campaign Consent ────────────────────────── */
    consentStatus: {
      type: String,
      enum: ['unknown', 'opted_in', 'opted_out'],
      default: 'unknown',
      index: true,
    },
    optedInAt: { type: Date },
    optedInSource: { type: String, enum: ['whatsapp', 'admin', 'import', 'form'] },
    optedOutAt: { type: Date },
    optedOutReason: { type: String },

    // Audit (who/when changed consent)
    consentUpdatedAt: { type: Date },
    consentUpdatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Staff' },
  },
  { timestamps: true }
);

module.exports = mongoose.model('WhatsAppUser', WhatsAppUserSchema);
