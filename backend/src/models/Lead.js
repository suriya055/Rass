const mongoose = require('mongoose');

const LeadSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    phone: { type: String, required: true, trim: true },
    courseInterest: { type: String, trim: true },
    source: {
      type: String,
      enum: ['whatsapp', 'manual', 'import'],
      default: 'whatsapp',
    },
    status: {
      type: String,
      enum: ['new', 'contacted', 'interested', 'enrolled', 'dropped'],
      default: 'new',
    },
    notes: { type: String },
    assignedTo: { type: mongoose.Schema.Types.ObjectId, ref: 'Staff' },
    lastContacted: { type: Date },

    /* ── Campaign Consent (mirrored) ─────────────── */
    consentStatus: {
      type: String,
      enum: ['unknown', 'opted_in', 'opted_out'],
      default: 'unknown',
      index: true,
    },
    optedInAt: { type: Date },
    optedOutAt: { type: Date },

    // Audit (who/when changed consent)
    consentUpdatedAt: { type: Date },
    consentUpdatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Staff' },
  },
  { timestamps: true }
);

// Index for fast filtering
LeadSchema.index({ status: 1, createdAt: -1 });
LeadSchema.index({ phone: 1 });

module.exports = mongoose.model('Lead', LeadSchema);
