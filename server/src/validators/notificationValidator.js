// server/src/validators/notificationValidator.js

const Joi = require('joi');

const mongoId = Joi.string().hex().length(24);

/* ── Valid notification types ──────────────────── */
const NOTIFICATION_TYPES = [
  'teacher_request_received',
  'teacher_request_approved',
  'teacher_request_rejected',
  'reattempt_permitted',
  'removed_from_class',
  'assignment_created',
  'assignment_closing_soon',
  'assignment_closed',
  'score_recorded',
  'admin_announcement',
  'monthly_leaderboard',
  'college_verified',
  'question_approved',
];

/* ── Valid audience values ─────────────────────── */
const AUDIENCE_VALUES = [
  'all',
  'students',
  'teachers',
  'colleges',
  'admins',
  'role',
  'college_members',
  'class_members',
  'specific',
];

/* ── Valid role values ─────────────────────────── */
const ROLE_VALUES = ['student', 'teacher', 'college', 'admin'];

/* ════════════════════════════════════════════════
   LIST NOTIFICATIONS (GET /)
════════════════════════════════════════════════ */
const listNotifsSchema = Joi.object({
  page:   Joi.number().integer().min(1).default(1),
  limit:  Joi.number().integer().min(1).max(50).default(20),
  unread: Joi.boolean(),
  type:   Joi.string().valid(...NOTIFICATION_TYPES).allow(''),
});

/* ════════════════════════════════════════════════
   NOTIFICATION ID PARAM (PATCH /:id/read)
════════════════════════════════════════════════ */
const notifIdParamSchema = Joi.object({
  id: mongoId.required(),
});

/* ════════════════════════════════════════════════
   BROADCAST (POST /broadcast)
   Full audience-aware schema — replaces old simple schema
════════════════════════════════════════════════ */
const broadcastSchema = Joi.object({
  title:    Joi.string().trim().min(2).max(100).required(),
  message:  Joi.string().trim().min(2).max(500).required(),
  link:     Joi.string().trim().max(300).allow('', null).default(null),

  audience: Joi.string()
    .valid(...AUDIENCE_VALUES)
    .default('all'),

  /* Conditional fields — only required when audience matches */
  role: Joi.when('audience', {
    is:   'role',
    then: Joi.string().valid(...ROLE_VALUES).required(),
    otherwise: Joi.string().valid(...ROLE_VALUES).allow('', null).optional(),
  }),

  collegeId: Joi.when('audience', {
    is:   'college_members',
    then: mongoId.required(),
    otherwise: mongoId.allow('', null).optional(),
  }),

  classGroupId: Joi.when('audience', {
    is:   'class_members',
    then: mongoId.required(),
    otherwise: mongoId.allow('', null).optional(),
  }),

  userIds: Joi.when('audience', {
    is:   'specific',
    then: Joi.array().items(mongoId).min(1).max(500).required(),
    otherwise: Joi.array().items(mongoId).max(500).optional(),
  }),

  priority:  Joi.string().valid('normal', 'important', 'urgent').default('normal'),
  type:      Joi.string().valid(...NOTIFICATION_TYPES).default('admin_announcement'),
  sendEmail: Joi.boolean().default(false),
});

/* ════════════════════════════════════════════════
   PREVIEW AUDIENCE (POST /preview-audience)
   Same shape as broadcast but title/message optional
   (we only need audience fields to count recipients)
════════════════════════════════════════════════ */
const previewAudienceSchema = Joi.object({
  audience: Joi.string()
    .valid(...AUDIENCE_VALUES)
    .default('all'),

  role: Joi.when('audience', {
    is:   'role',
    then: Joi.string().valid(...ROLE_VALUES).required(),
    otherwise: Joi.string().valid(...ROLE_VALUES).allow('', null).optional(),
  }),

  collegeId: Joi.when('audience', {
    is:   'college_members',
    then: mongoId.required(),
    otherwise: mongoId.allow('', null).optional(),
  }),

  classGroupId: Joi.when('audience', {
    is:   'class_members',
    then: mongoId.required(),
    otherwise: mongoId.allow('', null).optional(),
  }),

  userIds: Joi.when('audience', {
    is:   'specific',
    then: Joi.array().items(mongoId).min(1).max(500).required(),
    otherwise: Joi.array().items(mongoId).max(500).optional(),
  }),
});

/* ════════════════════════════════════════════════
   BROADCAST HISTORY (GET /broadcast-history)
════════════════════════════════════════════════ */
const historyQuerySchema = Joi.object({
  limit: Joi.number().integer().min(1).max(100).default(30),
});

/* ════════════════════════════════════════════════
   EXPORTS
════════════════════════════════════════════════ */
module.exports = {
  listNotifsSchema,
  notifIdParamSchema,
  broadcastSchema,
  previewAudienceSchema,
  historyQuerySchema,
};