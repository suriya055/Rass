const mongoose = require('mongoose');

const CampaignSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    type: { type: String, enum: ['template'], default: 'template' },

    // Legacy (free-text) - kept for backward compatibility
    messageTemplate: { type: String },

    // Template campaign fields
    templateName: { type: String, trim: true },
    languageCode: { type: String, default: 'en', trim: true },
    variables: { type: Array, default: [] }, // [{ index: 1, kind: 'field'|'text', value: 'name'|'courseInterest'|'...' }]
    consentOnly: { type: Boolean, default: true },

    audience: {
      status: { type: String },
      course: { type: String },
      source: { type: String },
    },
    totalRecipients: { type: Number, default: 0 },
    successCount: { type: Number, default: 0 },
    failCount: { type: Number, default: 0 },
    status: {
      type: String,
      enum: ['pending', 'sending', 'completed', 'failed', 'canceled'],
      default: 'pending',
    },
    startedAt: { type: Date },
    finishedAt: { type: Date },
    errorMessage: { type: String },
    results: [
      {
        leadId: { type: mongoose.Schema.Types.ObjectId, ref: 'Lead' },
        phone: String,
        status: { type: String, enum: ['sent', 'failed'] },
        error: String,
        sentAt: { type: Date, default: Date.now },
      },
    ],
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Staff' },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Campaign', CampaignSchema);
