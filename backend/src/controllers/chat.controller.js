const Chat = require('../models/Chat');
const WhatsAppUser = require('../models/WhatsAppUser');
const Staff = require('../models/Staff');
const { sendTextMessage } = require('../services/whatsapp.service');
const { getIo } = require('../config/socket');
const { success, error, paginated } = require('../utils/response');
const { generateResponse } = require('../services/ai.service');
const { queryKnowledgeBase } = require('../services/embed.service');
const Settings = require('../models/Settings');

/**
 * List all chats (sorted by last activity)
 * GET /api/chats
 */
exports.list = async (req, res) => {
  try {
    const { page = 1, limit = 30, flagged, takeover, search } = req.query;
    const filter = {};
    if (flagged === 'true') filter.isFlagged = true;
    if (takeover === 'true') filter.humanTakeover = true;

    const total = await Chat.countDocuments(filter);
    let chats = await Chat.find(filter)
      .sort({ lastActivity: -1 })
      .skip((page - 1) * limit)
      .limit(Number(limit))
      .lean();

    // Attach user display names
    const phones = chats.map((c) => c.phone);
    const users = await WhatsAppUser.find({ phone: { $in: phones } }).lean();
    const userMap = {};
    users.forEach((u) => (userMap[u.phone] = u));

    chats = chats.map((c) => ({
      ...c,
      user: userMap[c.phone] || { phone: c.phone },
      lastMessage: c.messages[c.messages.length - 1] || null,
    }));

    if (search) {
      const s = search.toLowerCase();
      chats = chats.filter(
        (c) =>
          c.phone.includes(s) ||
          (c.user?.displayName || '').toLowerCase().includes(s)
      );
    }

    return paginated(res, chats, total, page, limit);
  } catch (err) {
    return error(res, 'Failed to fetch chats.', 500);
  }
};

/**
 * Get single chat with full message history
 * GET /api/chats/:phone
 */
exports.getChat = async (req, res) => {
  try {
    const chat = await Chat.findOne({ phone: req.params.phone });
    if (!chat) return error(res, 'Chat not found.', 404);

    // Mark all user messages as read when admin opens the chat
    let changed = false;
    chat.messages.forEach((m) => {
      if (m.role === 'user' && !m.readByAdmin) {
        m.readByAdmin = true;
        changed = true;
      }
    });
    if (chat.unreadCount !== 0) {
      chat.unreadCount = 0;
      changed = true;
    }
    if (changed) await chat.save();

    const user = await WhatsAppUser.findOne({ phone: req.params.phone }).lean();
    return success(res, { chat: { ...chat.toObject(), user } });
  } catch (err) {
    return error(res, 'Failed to fetch chat.', 500);
  }
};

/**
 * Admin sends a manual reply (in human takeover mode)
 * POST /api/chats/:phone/reply
 */
exports.adminReply = async (req, res) => {
  try {
    const { message } = req.body;
    if (!message) return error(res, 'Message is required.', 400);

    const chat = await Chat.findOne({ phone: req.params.phone });
    if (!chat) return error(res, 'Chat not found.', 404);

    await sendTextMessage(req.params.phone, message);

    chat.messages.push({
      role: 'admin',
      content: message,
      timestamp: new Date(),
    });
    await chat.save();

    const io = getIo();
    if (io) io.emit('chat_update', { phone: req.params.phone, lastMessage: message, lastRole: 'admin' });

    return success(res, {}, 'Message sent.');
  } catch (err) {
    return error(res, 'Failed to send message.', 500);
  }
};

/**
 * Take over a chat (disable bot, enable admin replies)
 * POST /api/chats/:phone/takeover
 */
exports.takeover = async (req, res) => {
  try {
    const chat = await Chat.findOneAndUpdate(
      { phone: req.params.phone },
      { humanTakeover: true, takeoverBy: req.staff._id, takeoverAt: new Date() },
      { new: true, upsert: true }
    );
    const io = getIo();
    if (io) io.emit('chat_update', { phone: req.params.phone, humanTakeover: true });
    return success(res, { chat }, 'Chat taken over. Bot disabled.');
  } catch (err) {
    return error(res, 'Failed to take over chat.', 500);
  }
};

/**
 * Release a chat back to bot
 * POST /api/chats/:phone/release
 */
exports.release = async (req, res) => {
  try {
    const chat = await Chat.findOneAndUpdate(
      { phone: req.params.phone },
      { humanTakeover: false, takeoverBy: null, takeoverAt: null },
      { new: true }
    );
    const io = getIo();
    if (io) io.emit('chat_update', { phone: req.params.phone, humanTakeover: false });
    return success(res, { chat }, 'Chat released back to bot.');
  } catch (err) {
    return error(res, 'Failed to release chat.', 500);
  }
};

/**
 * Flag a chat
 * POST /api/chats/:phone/flag
 */
exports.flag = async (req, res) => {
  try {
    const { reason } = req.body;
    const chat = await Chat.findOneAndUpdate(
      { phone: req.params.phone },
      { isFlagged: true, flagReason: reason || '', flaggedBy: req.staff._id },
      { new: true }
    );
    return success(res, { chat }, 'Chat flagged.');
  } catch (err) {
    return error(res, 'Failed to flag chat.', 500);
  }
};

/**
 * Unflag a chat
 * POST /api/chats/:phone/unflag
 */
exports.unflag = async (req, res) => {
  try {
    const chat = await Chat.findOneAndUpdate(
      { phone: req.params.phone },
      { isFlagged: false, flagReason: '', flaggedBy: null },
      { new: true }
    );
    return success(res, { chat }, 'Chat unflagged.');
  } catch (err) {
    return error(res, 'Failed to unflag chat.', 500);
  }
};

/**
 * Test bot response from the dashboard
 * POST /api/chats/test-bot
 */
exports.testBot = async (req, res) => {
  try {
    const { message } = req.body;
    if (!message) return error(res, 'Message is required.', 400);

    const settings = await Settings.findOne();
    const context = await queryKnowledgeBase(message);
    const response = await generateResponse(message, context, settings);

    return success(res, {
      response,
      sources: [],
      contextFound: !!context,
    });
  } catch (err) {
    console.error('Bot test error:', err.message);
    return error(res, err.message || 'Failed to generate response. Check your Gemini API key.', 500);
  }
};
