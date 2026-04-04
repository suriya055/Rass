const WhatsAppUser = require('../models/WhatsAppUser');
const Chat = require('../models/Chat');
const Staff = require('../models/Staff');
const bcrypt = require('bcryptjs');
const { success, error, paginated } = require('../utils/response');

// --- WhatsApp User Management ---

exports.lookupUser = async (req, res) => {
  try {
    const user = await WhatsAppUser.findOne({ phone: req.params.phone });
    if (!user) return error(res, 'User not found.', 404);
    const chat = await Chat.findOne({ phone: req.params.phone }).select('totalMessages lastActivity humanTakeover isFlagged');
    return success(res, { user, chat });
  } catch (err) {
    return error(res, 'Failed to lookup user.', 500);
  }
};

exports.listUsers = async (req, res) => {
  try {
    const { page = 1, limit = 20, blocked, search } = req.query;
    const filter = {};
    if (blocked === 'true') filter.isBlocked = true;
    if (blocked === 'false') filter.isBlocked = false;
    if (search) {
      filter.$or = [
        { phone: new RegExp(search, 'i') },
        { displayName: new RegExp(search, 'i') },
      ];
    }
    const total = await WhatsAppUser.countDocuments(filter);
    const users = await WhatsAppUser.find(filter)
      .sort({ lastSeen: -1 })
      .skip((page - 1) * limit)
      .limit(Number(limit));
    return paginated(res, users, total, page, limit);
  } catch (err) {
    return error(res, 'Failed to fetch users.', 500);
  }
};

exports.blockUser = async (req, res) => {
  try {
    const user = await WhatsAppUser.findOneAndUpdate(
      { phone: req.params.phone },
      { isBlocked: true, blockReason: req.body.reason || '' },
      { new: true }
    );
    if (!user) return error(res, 'User not found.', 404);
    return success(res, { user }, `User ${req.params.phone} blocked.`);
  } catch (err) {
    return error(res, 'Failed to block user.', 500);
  }
};

exports.unblockUser = async (req, res) => {
  try {
    const user = await WhatsAppUser.findOneAndUpdate(
      { phone: req.params.phone },
      { isBlocked: false, blockReason: '' },
      { new: true }
    );
    if (!user) return error(res, 'User not found.', 404);
    return success(res, { user }, `User ${req.params.phone} unblocked.`);
  } catch (err) {
    return error(res, 'Failed to unblock user.', 500);
  }
};

exports.resetSession = async (req, res) => {
  try {
    const user = await WhatsAppUser.findOneAndUpdate(
      { phone: req.params.phone },
      { sessionState: 'idle', leadTemp: {} },
      { new: true }
    );
    if (!user) return error(res, 'User not found.', 404);
    return success(res, { user }, 'Session reset to idle.');
  } catch (err) {
    return error(res, 'Failed to reset session.', 500);
  }
};

exports.setConsent = async (req, res) => {
  try {
    const { consentStatus, reason } = req.body;
    if (!['unknown', 'opted_in', 'opted_out'].includes(consentStatus)) {
      return error(res, 'Invalid consentStatus.', 400);
    }

    const update = { consentStatus };
    const now = new Date();
    update.consentUpdatedAt = now;
    update.consentUpdatedBy = req.staff?._id || null;

    if (consentStatus === 'opted_in') {
      update.optedInAt = now;
      update.optedInSource = 'admin';
      update.optedOutAt = null;
      update.optedOutReason = null;
    } else if (consentStatus === 'opted_out') {
      update.optedOutAt = now;
      update.optedOutReason = reason || 'admin';
    }

    const user = await WhatsAppUser.findOneAndUpdate(
      { phone: req.params.phone },
      { $set: update },
      { new: true }
    );
    if (!user) return error(res, 'User not found.', 404);

    // Mirror to lead (if present)
    const leadUpdate = { consentStatus: user.consentStatus };
    if (user.consentStatus === 'opted_in') leadUpdate.optedInAt = user.optedInAt;
    if (user.consentStatus === 'opted_out') leadUpdate.optedOutAt = user.optedOutAt;
    leadUpdate.consentUpdatedAt = user.consentUpdatedAt || now;
    leadUpdate.consentUpdatedBy = req.staff?._id || null;
    await require('../models/Lead').updateMany({ phone: req.params.phone }, { $set: leadUpdate });

    return success(res, { user }, 'Consent updated.');
  } catch (err) {
    return error(res, 'Failed to update consent.', 500);
  }
};

// --- Staff Management (ADMIN only) ---

exports.listStaff = async (req, res) => {
  try {
    const staff = await Staff.find({}).select('-passwordHash -otp -otpExpiry').sort({ createdAt: -1 });
    return success(res, { staff });
  } catch (err) {
    return error(res, 'Failed to fetch staff.', 500);
  }
};

exports.createStaff = async (req, res) => {
  try {
    const { staffId, name, email, role, password } = req.body;
    if (!staffId || !name || !email || !password) return error(res, 'All fields are required.', 400);

    const exists = await Staff.findOne({ staffId: staffId.toUpperCase() });
    if (exists) return error(res, 'Staff ID already exists.', 409);

    const staff = await Staff.create({ staffId, name, email, passwordHash: password, role: role || 'STAFF' });

    return success(res, { staff: staff.toSafeObject() }, 'Staff member created.', 201);
  } catch (err) {
    return error(res, 'Failed to create staff.', 500);
  }
};

exports.updateStaff = async (req, res) => {
  try {
    const { name, email, role, isActive } = req.body;
    const staff = await Staff.findByIdAndUpdate(
      req.params.id,
      { ...(name && { name }), ...(email && { email }), ...(role && { role }), ...(isActive !== undefined && { isActive }) },
      { new: true }
    ).select('-passwordHash -otp -otpExpiry');
    if (!staff) return error(res, 'Staff not found.', 404);
    return success(res, { staff }, 'Staff updated.');
  } catch (err) {
    return error(res, 'Failed to update staff.', 500);
  }
};
