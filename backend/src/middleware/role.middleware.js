const { error } = require('../utils/response');

/**
 * Role guard middleware factory
 * Usage: requireRole('ADMIN') or requireRole(['ADMIN', 'STAFF'])
 */
const requireRole = (roles) => (req, res, next) => {
  const allowedRoles = Array.isArray(roles) ? roles : [roles];
  if (!req.staff || !allowedRoles.includes(req.staff.role)) {
    return error(res, "You don't have permission for this action.", 403);
  }
  next();
};

module.exports = { requireRole };
