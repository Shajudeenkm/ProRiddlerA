// server/src/validators/userValidator.js

const Joi = require('joi');
const { ROLE_VALUES } = require('../utils/roles');

// ════════════════════════════════════════════════════
//  UPDATE PROFILE (self)
//  Milestone 2.5: accepts independentTeacher boolean
// ════════════════════════════════════════════════════
const updateProfileSchema = Joi.object({
  name:               Joi.string().trim().min(2).max(80),
  bio:                Joi.string().trim().max(300).allow(''),
  avatarUrl:          Joi.string().uri({ allowRelative: true }).allow(''),
  independentTeacher: Joi.boolean(),
  seekingEmployment:  Joi.boolean(),
  targetField:        Joi.string().trim().max(50).allow(''),
  experience:         Joi.number().integer().min(0).max(50),
}).min(1);

// ════════════════════════════════════════════════════
//  UPDATE EMAIL (self) — requires password confirmation
// ════════════════════════════════════════════════════
const updateEmailSchema = Joi.object({
  newEmail: Joi.string()
    .trim()
    .lowercase()
    .email()
    .required()
    .messages({
      'string.empty': 'New email is required',
      'string.email': 'Please enter a valid email address',
    }),
  currentPassword: Joi.string()
    .min(1)
    .required()
    .messages({
      'string.empty': 'Current password is required',
    }),
});

// ════════════════════════════════════════════════════
//  ADMIN UPDATE USER
//  Milestone 2.5: admin can also toggle independentTeacher
// ════════════════════════════════════════════════════
const adminUpdateUserSchema = Joi.object({
  name:               Joi.string().trim().min(2).max(80),
  role:               Joi.string().valid(...ROLE_VALUES),
  isActive:           Joi.boolean(),
  isEmailVerified:    Joi.boolean(),
  college:            Joi.string().hex().length(24).allow(null),
  teacher:            Joi.string().hex().length(24).allow(null),
  independentTeacher: Joi.boolean(),
  loginAttempts:      Joi.number().integer().min(0),
  lockUntil:          Joi.date().allow(null),
}).min(1);

// ════════════════════════════════════════════════════
//  PARAM + LIST QUERY
// ════════════════════════════════════════════════════
const userIdParamSchema = Joi.object({
  id: Joi.string().hex().length(24).required(),
});

const listUsersQuerySchema = Joi.object({
  role:   Joi.string().valid(...ROLE_VALUES),
  search: Joi.string().trim().max(80).allow(''),
  page:   Joi.number().integer().min(1).default(1),
  limit:  Joi.number().integer().min(1).max(100).default(20),
});

module.exports = {
  updateProfileSchema,
  updateEmailSchema,
  adminUpdateUserSchema,
  userIdParamSchema,
  listUsersQuerySchema,
};