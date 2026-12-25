// \server\src\middleware\adminMiddleware.js

const ApiError = require('../utils/apiError');
const { ROLES, ROLE_HIERARCHY, isAtLeast } = require('../utils/roles');

// ════════════════════════════════════════════════════
//  Role-based authorisation middleware
//
//  restrictTo('admin')                     → admin only
//  restrictTo('teacher', 'admin')          → teacher OR admin
//  restrictTo(...TEACHER_AND_ABOVE)        → teacher | college | admin
//  minRole(ROLES.TEACHER)                  → teacher and above
// ════════════════════════════════════════════════════

// Pillar #4 — granular role whitelist
const restrictTo = (...allowedRoles) => (req, res, next) => {
  if (!req.user) {
    return next(new ApiError(401, 'Not authenticated'));
  }
  if (!allowedRoles.includes(req.user.role)) {
    return next(
      new ApiError(
        403,
        `Forbidden: role '${req.user.role}' cannot access this resource`
      )
    );
  }
  next();
};

// Hierarchy-based check (teacher = 2, college = 3, admin = 4)
const minRole = (minimumRole) => (req, res, next) => {
  if (!req.user) {
    return next(new ApiError(401, 'Not authenticated'));
  }
  if (!isAtLeast(req.user.role, minimumRole)) {
    return next(new ApiError(403, 'Insufficient privileges'));
  }
  next();
};

// Convenience shortcuts
const adminOnly       = restrictTo(ROLES.ADMIN);
const teacherOrAbove  = restrictTo(ROLES.TEACHER, ROLES.COLLEGE, ROLES.ADMIN);
const teacherOnly     = restrictTo(ROLES.TEACHER);

// Owner OR admin check — use inside controllers
// Returns true if user is admin OR owns the resource
const isOwnerOrAdmin = (req, resourceCreatedById) => {
  if (!req.user) return false;
  if (req.user.role === ROLES.ADMIN) return true;
  return resourceCreatedById?.toString() === req.user._id.toString();
};

module.exports = {
  restrictTo,
  minRole,
  adminOnly,
  teacherOrAbove,
  teacherOnly,
  isOwnerOrAdmin,
};