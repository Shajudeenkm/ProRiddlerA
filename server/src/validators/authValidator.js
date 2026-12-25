// server/src/validators/authValidator.js
const Joi = require('joi');
const { ROLE_VALUES, ROLES } = require('../utils/roles');

// ════════════════════════════════════════════════════
//  Auth payload schemas (Pillar #3 — Input Validation)
// ════════════════════════════════════════════════════

// Strong password: ≥8 chars, ≥1 uppercase, ≥1 lowercase, ≥1 number, ≥1 special char
const passwordRule = Joi.string()
  .min(8)
  .max(128)
  .pattern(/[A-Z]/, 'uppercase letter')
  .pattern(/[a-z]/, 'lowercase letter')
  .pattern(/[0-9]/, 'number')
  .pattern(/[!@#$%^&*(),.?":{}|<>]/, 'special character')
  .required()
  .messages({
    'string.pattern.name': 'Password must contain at least one {#name}',
    'string.min': 'Password must be at least 8 characters',
    'any.required': 'Password is required'
  });

const signupSchema = Joi.object({
  name: Joi.string().trim().min(2).max(80).required(),
  email: Joi.string().trim().lowercase().email().required(),
  password: passwordRule,
  // Anyone can self-register as student or teacher.
  // college/admin must be promoted by an existing admin.
  role: Joi.string()
    .valid(ROLES.STUDENT, ROLES.TEACHER)
    .default(ROLES.STUDENT)
});

const loginSchema = Joi.object({
  email: Joi.string().trim().lowercase().email().required(),
  password: Joi.string().required()
});

const collegeLoginSchema = Joi.object({
  email: Joi.string().trim().lowercase().email().required(),
  password: Joi.string().required(),
  collegeCode: Joi.string().trim().uppercase().required().messages({
    'any.required': 'College code is required',
    'string.empty': 'College code cannot be empty',
  }),
});

const refreshSchema = Joi.object({
  refreshToken: Joi.string().optional() // optional because we read from cookie
});

const forgotPasswordSchema = Joi.object({
  email: Joi.string().trim().lowercase().email().required()
});

const resetPasswordSchema = Joi.object({
  password: passwordRule
});

module.exports = {
  signupSchema,
  loginSchema,
  collegeLoginSchema,
  refreshSchema,
  forgotPasswordSchema,
  resetPasswordSchema
};