// server/src/validators/quizValidator.js

'use strict';

const Joi = require('joi');
const { SUPPORTED_LANGUAGES } = require('../models/Quiz');

// ════════════════════════════════════════════════════
//  Quiz payload validators
//
//  Milestone 4A: Either `language` OR `subject` required,
//  not both. Joi.xor() enforces exactly one.
// ════════════════════════════════════════════════════

const createQuizSchema = Joi.object({
  // EITHER language (legacy) OR subject (new way)
  language: Joi.string().lowercase().valid(...SUPPORTED_LANGUAGES),
  subject:  Joi.string().hex().length(24),

  displayName:        Joi.string().trim().min(1).max(60).required(),
  description:        Joi.string().trim().max(500).allow(''),
  iconUrl:            Joi.string().uri({ allowRelative: true }).allow(''),
  bannerUrl:          Joi.string().uri({ allowRelative: true }).allow(''),
  totalLevels:        Joi.number().integer().min(1).max(20).default(5),
  questionsPerLevel:  Joi.number().integer().min(1).max(50).default(5),
  totalDurationSec:   Joi.number().integer().min(30).max(3600).default(300),
  passingScorePct:    Joi.number().min(0).max(100).default(50),
  maxHintsPerSession: Joi.number().integer().min(0).max(10).default(3),
  isPublished:        Joi.boolean().default(false),
  isPremium:          Joi.boolean().default(false),
})
  .xor('language', 'subject')   // exactly one required
  .messages({
    'object.xor':         'Quiz must have either a language OR a subject, not both',
    'object.missing':     'Quiz must have either a language OR a subject',
  });

const updateQuizSchema = Joi.object({
  displayName:        Joi.string().trim().min(1).max(60),
  description:        Joi.string().trim().max(500).allow(''),
  iconUrl:            Joi.string().uri({ allowRelative: true }).allow(''),
  bannerUrl:          Joi.string().uri({ allowRelative: true }).allow(''),
  totalLevels:        Joi.number().integer().min(1).max(20),
  questionsPerLevel:  Joi.number().integer().min(1).max(50),
  totalDurationSec:   Joi.number().integer().min(30).max(3600),
  passingScorePct:    Joi.number().min(0).max(100),
  maxHintsPerSession: Joi.number().integer().min(0).max(10),
  isPublished:        Joi.boolean(),
  isPremium:          Joi.boolean(),
}).min(1);

const quizIdParamSchema = Joi.object({
  id: Joi.string().hex().length(24).required(),
});

const languageParamSchema = Joi.object({
  language: Joi.string().lowercase().valid(...SUPPORTED_LANGUAGES).required(),
});

module.exports = {
  createQuizSchema,
  updateQuizSchema,
  quizIdParamSchema,
  languageParamSchema,
};