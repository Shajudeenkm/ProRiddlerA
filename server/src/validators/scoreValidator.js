// server/src/validators/scoreValidator.js
const Joi = require('joi');
const { SUPPORTED_LANGUAGES } = require('../models/Quiz');

const mongoId = Joi.string()
  .pattern(/^[a-f\d]{24}$/i)
  .messages({
    'string.pattern.base': '{{#label}} must be a valid MongoDB ObjectId (24 hex characters)',
  });

const subjectSlug = Joi.string()
  .lowercase()
  .trim()
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
  .max(120)
  .messages({
    'string.pattern.base': '{{#label}} must be a valid slug (lowercase, hyphens only)',
  });

const submitScoreSchema = Joi.object({
  sessionId: mongoId.required().label('Session ID'),
});

const myScoresQuerySchema = Joi.object({
  page: Joi.number().integer().min(1).default(1),
  limit: Joi.number().integer().min(1).max(100).default(10),
  language: Joi.string().lowercase().valid(...SUPPORTED_LANGUAGES),
  subject: mongoId.label('Subject ID'),
});

const leaderboardParamSchema = Joi.object({
  language: Joi.string()
    .lowercase()
    .valid(...SUPPORTED_LANGUAGES)
    .required()
    .label('Language')
    .messages({
      'any.only': `language must be one of: ${SUPPORTED_LANGUAGES.join(', ')}`,
    }),
});

const leaderboardQuerySchema = Joi.object({
  page: Joi.number().integer().min(1).default(1),
  limit: Joi.number().integer().min(1).max(100).default(10),
  level: Joi.number().integer().min(1).max(20),
});

const subjectLeaderboardParamSchema = Joi.object({
  slug: subjectSlug.required().label('Subject slug'),
});

const subjectLeaderboardQuerySchema = Joi.object({
  page: Joi.number().integer().min(1).default(1),
  limit: Joi.number().integer().min(1).max(100).default(10),
  level: Joi.number().integer().min(1).max(20),
});

module.exports = {
  submitScoreSchema,
  myScoresQuerySchema,
  leaderboardParamSchema,
  leaderboardQuerySchema,
  subjectLeaderboardParamSchema,
  subjectLeaderboardQuerySchema,
};  