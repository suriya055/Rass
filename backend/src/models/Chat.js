const mongoose = require('mongoose');

const MessageSchema = new mongoose.Schema({
  role: {
    type: String,
    enum: ['user', 'assistant', 'admin'],
    required: true,
  },
  content: { type: String, required: true },
  timestamp: { type: Date, default: Date.now },
  waMessageId: { type: String }, // WhatsApp message ID for deduplication
  readByAdmin: { type: Boolean, default: false },
});

const ChatSchema = new mongoose.Schema(
  {
    phone: { type: String, required: true, unique: true, index: true },
    messages: [MessageSchema],

    // Human takeover
    humanTakeover: { type: Boolean, default: false },
    takeoverBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Staff' },
    takeoverAt: { type: Date },

    // Flagging
    isFlagged: { type: Boolean, default: false },
    flagReason: { type: String },
    flaggedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Staff' },

    lastActivity: { type: Date, default: Date.now },
    totalMessages: { type: Number, default: 0 },
    unreadCount: { type: Number, default: 0 },
  },
  { timestamps: true }
);

ChatSchema.pre('save', function (next) {
  this.lastActivity = Date.now();
  this.totalMessages = this.messages.length;
  next();
});

module.exports = mongoose.model('Chat', ChatSchema);
