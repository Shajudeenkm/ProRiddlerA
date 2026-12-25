// server/src/validators/questionValidator.js
//
// v12 additions:
//   • questionSearchSchema  — global search across all questions
//   • reportQuestionSchema  — teacher reports a question to admin
//   • resolveReportSchema   — admin resolves a report
//   • listReportsQuerySchema — admin lists reports with filters
//   • reportIdParamSchema   — :id + :reportId params

'use strict';

const Joi = require('joi');
const { SUPPORTED_LANGUAGES } = require('../models/Quiz');
const { REPORT_CATEGORIES }   = require('../models/QuestionReport');

// ─── Reusable primitives ──────────────────────────────────────────────────────

const mongoId = Joi.string()
  .pattern(/^[a-f\d]{24}$/i)
  .messages({ 'string.pattern.base': '{{#label}} must be a valid MongoDB ObjectId (24 hex characters)' });

const answerKey = Joi.string()
  .lowercase()
  .pattern(/^[a-f]$/)
  .messages({ 'string.pattern.base': '{{#label}} must be a single letter between a and f' });

const optionsSchema = Joi.object()
  .pattern(/^[a-f]$/, Joi.string().trim().max(1500).required())
  .min(2)
  .max(6)
  .messages({
    'object.min': 'options must have at least 2 choices',
    'object.max': 'options cannot have more than 6 choices',
  });

const subjectSlugSchema = Joi.string()
  .lowercase()
  .trim()
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
  .max(120)
  .messages({ 'string.pattern.base': '{{#label}} must be a valid slug (lowercase, hyphens only)' });

// ─── Param schemas ────────────────────────────────────────────────────────────

const questionIdParamSchema = Joi.object({
  id: mongoId.required().label('Question ID'),
});

const sessionIdParamSchema = Joi.object({
  sessionId: mongoId.required().label('Session ID'),
});

const reportIdParamSchema = Joi.object({
  id: mongoId.required().label('Question ID'),
});

const languageLevelParamSchema = Joi.object({
  language: Joi.string().lowercase().valid(...SUPPORTED_LANGUAGES).required().label('Language')
    .messages({ 'any.only': `language must be one of: ${SUPPORTED_LANGUAGES.join(', ')}` }),
  level: Joi.number().integer().min(1).max(20).required().label('Level'),
});

// ─── Session schemas ──────────────────────────────────────────────────────────

const startSessionSchema = Joi.object({
  language:      Joi.string().lowercase().valid(...SUPPORTED_LANGUAGES).label('Language'),
  subjectSlug:   subjectSlugSchema.label('Subject slug'),
  level:         Joi.number().integer().min(1).max(20).required().label('Level'),
  uiLanguage:    Joi.string().valid('en', 'ml').default('en').label('UI language'),
  mode:          Joi.string().valid('practice', 'championship').default('championship').label('Mode'),
  questionCount: Joi.number().integer().min(3).max(50).allow(null).default(null).label('Question count'),
  assignmentId:  mongoId.allow(null).optional().label('Assignment ID'),
  forceFresh:    Joi.boolean().default(false).label('Force fresh'),
})
  .xor('language', 'subjectSlug')
  .messages({
    'object.xor':     'Provide either language OR subjectSlug, not both',
    'object.missing': 'Provide either language OR subjectSlug',
  });

const checkActiveSessionSchema = Joi.object({
  language:    Joi.string().lowercase().valid(...SUPPORTED_LANGUAGES).label('Language'),
  subjectSlug: subjectSlugSchema.label('Subject slug'),
  level:       Joi.number().integer().min(1).max(20).required().label('Level'),
})
  .xor('language', 'subjectSlug')
  .messages({
    'object.xor':     'Provide either language OR subjectSlug, not both',
    'object.missing': 'Provide either language OR subjectSlug',
  });

// ─── Question body schemas ────────────────────────────────────────────────────

const createQuestionSchema = Joi.object({
  quiz:            mongoId.required().label('Quiz ID'),
  level:           Joi.number().integer().min(1).max(20).required().label('Level'),
  order:           Joi.number().integer().min(0).default(0).label('Order'),
  title:           Joi.string().trim().max(120).required().label('Title'),
  questionText:    Joi.string().trim().max(1500).required().label('Question text'),
  instruction:     Joi.string().trim().max(200).default('Select your answer then Confirm.').label('Instruction'),
  backgroundImage: Joi.string().trim().max(200).allow(null, '').default(null).label('Background image'),
  codeSnippet:     Joi.string().trim().max(2000).allow(null, '').default(null).label('Code snippet'),
  options:         optionsSchema.required(),
  correctAnswer:   answerKey.required().label('Correct answer'),
  correctFeedback: Joi.string().trim().max(500).required().label('Correct feedback'),
  wrongFeedback:   Joi.string().trim().max(500).required().label('Wrong feedback'),
  hint:            Joi.string().trim().max(400).allow(null, '').default(null).label('Hint'),
  hintCost:        Joi.number().integer().min(0).max(10).default(1).label('Hint cost'),
  explanation:     Joi.string().trim().max(1500).allow(null, '').default(null).label('Explanation'),
  difficulty:      Joi.string().valid('easy', 'medium', 'hard').default('easy').label('Difficulty'),
  points:          Joi.number().integer().min(1).max(100).default(10).label('Points'),
  timeLimit:       Joi.number().integer().min(5).max(600).default(30).label('Time limit (seconds)'),
  tags:            Joi.array().items(Joi.string().trim().max(40)).max(20).default([]).label('Tags'),
});

const updateQuestionSchema = Joi.object({
  level:           Joi.number().integer().min(1).max(20).label('Level'),
  order:           Joi.number().integer().min(0).label('Order'),
  title:           Joi.string().trim().max(120).label('Title'),
  questionText:    Joi.string().trim().max(1500).label('Question text'),
  instruction:     Joi.string().trim().max(200).label('Instruction'),
  backgroundImage: Joi.string().trim().max(200).allow(null, '').label('Background image'),
  codeSnippet:     Joi.string().trim().max(2000).allow(null, '').label('Code snippet'),
  options:         optionsSchema,
  correctAnswer:   answerKey.label('Correct answer'),
  correctFeedback: Joi.string().trim().max(500).label('Correct feedback'),
  wrongFeedback:   Joi.string().trim().max(500).label('Wrong feedback'),
  hint:            Joi.string().trim().max(400).allow(null, '').label('Hint'),
  hintCost:        Joi.number().integer().min(0).max(10).label('Hint cost'),
  explanation:     Joi.string().trim().max(1500).label('Explanation'),
  difficulty:      Joi.string().valid('easy', 'medium', 'hard').label('Difficulty'),
  points:          Joi.number().integer().min(1).max(100).label('Points'),
  timeLimit:       Joi.number().integer().min(5).max(600).label('Time limit (seconds)'),
  tags:            Joi.array().items(Joi.string().trim().max(40)).max(20).label('Tags'),
  isActive:        Joi.boolean().label('Is active'),
}).min(1).messages({ 'object.min': 'Request body must contain at least one field to update' });

const verifyAnswerSchema = Joi.object({
  sessionId:    mongoId.required().label('Session ID'),
  selected:     answerKey.required().label('Selected answer'),
  timeTakenSec: Joi.number().integer().min(0).max(3600).default(0).label('Time taken'),
});

const useHintSchema = Joi.object({
  sessionId: mongoId.required().label('Session ID'),
});

const reorderQuestionsSchema = Joi.object({
  items: Joi.array()
    .items(Joi.object({
      id:    mongoId.required().label('Question ID'),
      order: Joi.number().integer().min(0).required().label('Order'),
    }))
    .min(1).max(200).required().label('Reorder items'),
});

const listQuestionsQuerySchema = Joi.object({
  difficulty: Joi.string().valid('easy', 'medium', 'hard').label('Difficulty'),
  isActive:   Joi.boolean().default(true).label('Is active'),
});

// ─── v12: Global question search ─────────────────────────────────────────────

const questionSearchSchema = Joi.object({
  q: Joi.string().trim().min(2).max(200).required()
    .label('Search query')
    .messages({ 'string.min': 'Search query must be at least 2 characters' }),
  quizId:      mongoId.allow('', null).optional().label('Quiz ID'),
  difficulty:  Joi.string().valid('easy', 'medium', 'hard', 'all').default('all').label('Difficulty'),
  level:       Joi.number().integer().min(1).max(20).allow(null).optional().label('Level'),
  mastersOnly: Joi.boolean().default(true).label('Masters only'),
  page:        Joi.number().integer().min(1).default(1),
  limit:       Joi.number().integer().min(1).max(100).default(20),
});

// ─── v12: Report question (teacher submits) ───────────────────────────────────

const reportQuestionSchema = Joi.object({
  category: Joi.string()
    .valid(...REPORT_CATEGORIES)
    .required()
    .label('Report category')
    .messages({ 'any.only': `category must be one of: ${REPORT_CATEGORIES.join(', ')}` }),

  description: Joi.string()
    .trim()
    .min(20)
    .max(500)
    .required()
    .label('Description')
    .messages({
      'string.min':   'Please provide at least 20 characters describing the issue',
      'string.empty': 'Description is required',
    }),
});

// ─── v12: Admin resolve report ───────────────────────────────────────────────

const resolveReportSchema = Joi.object({
  status: Joi.string()
    .valid('reviewed', 'resolved', 'dismissed')
    .required()
    .label('Status')
    .messages({ 'any.only': 'status must be: reviewed, resolved, or dismissed' }),

  adminNote: Joi.string()
    .trim()
    .max(500)
    .allow(null, '')
    .optional()
    .label('Admin note'),
});

// ─── v12: Admin list reports query ───────────────────────────────────────────

const listReportsQuerySchema = Joi.object({
  status: Joi.string()
    .valid('pending', 'reviewed', 'resolved', 'dismissed', 'all')
    .default('all')
    .label('Status'),

  category: Joi.string()
    .valid(...REPORT_CATEGORIES, 'all')
    .default('all')
    .label('Category'),

  questionId: mongoId.allow('', null).optional().label('Question ID'),

  page:  Joi.number().integer().min(1).default(1),
  limit: Joi.number().integer().min(1).max(100).default(20),
});

// ─── Exports ──────────────────────────────────────────────────────────────────

module.exports = {
  // Params
  questionIdParamSchema,
  sessionIdParamSchema,
  reportIdParamSchema,
  languageLevelParamSchema,
  // Session
  startSessionSchema,
  checkActiveSessionSchema,
  // Question CRUD
  createQuestionSchema,
  updateQuestionSchema,
  verifyAnswerSchema,
  useHintSchema,
  reorderQuestionsSchema,
  listQuestionsQuerySchema,
  // v12 NEW
  questionSearchSchema,
  reportQuestionSchema,
  resolveReportSchema,
  listReportsQuerySchema,
};