// \server\src\utils\roles.js

// ════════════════════════════════════════════════════
//  Centralised role + permission constants.
//  Import these EVERYWHERE instead of hardcoding strings.
// ════════════════════════════════════════════════════

const ROLES = Object.freeze({
  STUDENT:   'student',
  TEACHER:   'teacher',
  COLLEGE:   'college',
  RECRUITER: 'recruiter', // NEW
  ADMIN:     'admin',
});

const ROLE_HIERARCHY = Object.freeze({
  [ROLES.STUDENT]:   1,
  [ROLES.RECRUITER]: 1, // Same tier as student for general access
  [ROLES.TEACHER]:   2,
  [ROLES.COLLEGE]:   3,
  [ROLES.ADMIN]:     4,
});

const ROLE_VALUES = Object.values(ROLES);

// ─── Permission helpers ──────────────────────────────────

// Is userRole at or above minRole in hierarchy?
const isAtLeast = (userRole, minRole) =>
  (ROLE_HIERARCHY[userRole] || 0) >= (ROLE_HIERARCHY[minRole] || 0);

// Can this role create/manage questions?
const canManageQuestions = (role) =>
  [ROLES.TEACHER, ROLES.ADMIN].includes(role);

// Can this role approve teacher questions into public pool?
const canApproveQuestions = (role) => role === ROLES.ADMIN;

// Can this role create assignments?
const canCreateAssignments = (role) =>
  [ROLES.TEACHER, ROLES.ADMIN].includes(role);

// Can this role manage users?
const canManageUsers = (role) => role === ROLES.ADMIN;

// Can this role verify colleges?
const canVerifyColleges = (role) => role === ROLES.ADMIN;

// Is this role a teacher or above (teacher + college + admin)?
const isTeacherOrAbove = (role) => isAtLeast(role, ROLES.TEACHER);

// Is this role a student only?
const isStudentOnly = (role) => role === ROLES.STUDENT;

// Can this role search & view graduate/placement directory?
const canViewPlacements = (role) =>
  [ROLES.RECRUITER, ROLES.COLLEGE, ROLES.ADMIN].includes(role);

// ─── Route-level role arrays ─────────────────────────────
// Use these directly in restrictTo() calls

const RECRUITER_AND_ABOVE = [ROLES.RECRUITER, ROLES.COLLEGE, ROLES.ADMIN];
const TEACHER_AND_ABOVE = [ROLES.TEACHER, ROLES.COLLEGE, ROLES.ADMIN];
const COLLEGE_AND_ABOVE = [ROLES.COLLEGE, ROLES.ADMIN];
const ADMIN_ONLY        = [ROLES.ADMIN];
const ALL_ROLES         = ROLE_VALUES;

module.exports = {
  ROLES,
  ROLE_HIERARCHY,
  ROLE_VALUES,
  isAtLeast,
  canManageQuestions,
  canApproveQuestions,
  canCreateAssignments,
  canManageUsers,
  canVerifyColleges,
  canViewPlacements,
  isTeacherOrAbove,
  isStudentOnly,
  RECRUITER_AND_ABOVE,
  TEACHER_AND_ABOVE,
  COLLEGE_AND_ABOVE,
  ADMIN_ONLY,
  ALL_ROLES,
};