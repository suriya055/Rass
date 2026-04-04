const jwt = require('jsonwebtoken');
const Staff = require('../models/Staff');
const { error } = require('../utils/response');

/**
 * Verify JWT token from Authorization header
 */
const authenticate = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return error(res, 'No token provided. Please log in.', 401);
    }

    const token = authHeader.split(' ')[1];
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    const staff = await Staff.findById(decoded.id).select('-passwordHash -otp -otpExpiry');
    if (!staff || !staff.isActive) {
      return error(res, 'Account not found or deactivated.', 401);
    }

    req.staff = staff;
    next();
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      return error(res, 'Session expired. Please log in again.', 401);
    }
    return error(res, 'Invalid token. Please log in again.', 401);
  }
};

/**
 * Authorize roles for a route
 */
const authorize = (...roles) => {
  return (req, res, next) => {
    if (!req.staff || !roles.includes(req.staff.role)) {
      return error(res, 'Access denied. You do not have the required permissions.', 403);
    }
    next();
  };
};

module.exports = { authenticate, authorize };
