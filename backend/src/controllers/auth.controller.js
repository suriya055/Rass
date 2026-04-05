const jwt = require('jsonwebtoken');
const Staff = require('../models/Staff');
const { generateOtp, sendOtp, getOtpExpiry, validateOtp } = require('../services/otp.service');
const { success, error } = require('../utils/response');

/**
 * STEP 1: Login with Staff ID and password → sends OTP
 * POST /api/auth/login
 */
exports.login = async (req, res) => {
  try {
    const { staffId, password } = req.body;
    if (!staffId || !password) return error(res, 'Staff ID and password are required.', 400);

    const staff = await Staff.findOne({ staffId: staffId.toUpperCase() });
    if (!staff || !staff.isActive) return error(res, 'Access denied. Contact IT support.', 401);

    const isMatch = await staff.comparePassword(password);
    if (!isMatch) return error(res, 'Invalid credentials. Please try again.', 401);

    // Optional pilot mode: disable OTP and return JWT directly (use only if SMTP isn't configured yet)
    if (String(process.env.AUTH_REQUIRE_OTP || 'true').toLowerCase() === 'false') {
      const token = jwt.sign(
        { id: staff._id, role: staff.role, staffId: staff.staffId },
        process.env.JWT_SECRET,
        { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
      );

      return success(res, {
        token,
        staff: staff.toSafeObject(),
        otpRequired: false,
      }, 'Login successful.');
    }

    // Generate and save OTP
    const otp = generateOtp();
    staff.otp = otp;
    staff.otpExpiry = getOtpExpiry();
    await staff.save();

    // Send OTP email
    await sendOtp(staff.email, otp, staff.name);

    return success(res, {
      email: staff.email.replace(/(.{2}).*(@.*)/, '$1***$2'),
      otpRequired: true,
    }, 'OTP sent to your registered email.');
  } catch (err) {
    console.error('Login error:', err);
    return error(res, 'Login failed. Please try again.', 500);
  }
};

/**
 * STEP 2: Verify OTP → returns JWT
 * POST /api/auth/verify-otp
 */
exports.verifyOtp = async (req, res) => {
  try {
    const { staffId, otp } = req.body;
    if (!staffId || !otp) return error(res, 'Staff ID and OTP are required.', 400);

    const staff = await Staff.findOne({ staffId: staffId.toUpperCase() });
    if (!staff) return error(res, 'Access denied. Contact IT support.', 401);

    const { valid, reason } = validateOtp(staff.otp, staff.otpExpiry, otp);
    if (!valid) return error(res, reason, 401);

    // Clear OTP
    staff.otp = null;
    staff.otpExpiry = null;
    staff.lastLogin = new Date();
    await staff.save();

    // Issue JWT
    const token = jwt.sign(
      { id: staff._id, role: staff.role, staffId: staff.staffId },
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
    );

    return success(res, {
      token,
      staff: staff.toSafeObject(),
    }, 'Login successful.');
  } catch (err) {
    console.error('OTP verify error:', err);
    return error(res, 'Verification failed. Please try again.', 500);
  }
};

/**
 * GET /api/auth/me — Get current staff profile
 */
exports.getMe = async (req, res) => {
  return success(res, { staff: req.staff.toObject ? req.staff.toObject() : req.staff });
};

/**
 * POST /api/auth/change-password
 */
exports.changePassword = async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;
    if (!currentPassword || !newPassword) return error(res, 'Both current and new password are required.', 400);
    if (newPassword.length < 8) return error(res, 'Password must be at least 8 characters.', 400);

    const staff = await Staff.findById(req.staff._id);
    const isMatch = await staff.comparePassword(currentPassword);
    if (!isMatch) return error(res, 'Current password is incorrect.', 401);

    staff.passwordHash = newPassword;
    await staff.save();

    return success(res, {}, 'Password updated successfully.');
  } catch (err) {
    return error(res, 'Failed to update password.', 500);
  }
};
