// server/src/validators/assignmentValidator.js
//
// v12 — Multi-subject assignment support:
//   • quiz:          now optional
//   • level:         now optional
//   • sourceQuizzes: NEW — array of { quiz, subject? }
//   • createAssignmentSchema: quiz + level both optional (mixed allowed)
//   • pickerQuerySchema:      REBUILT — accepts subjectSlugs[] + search

'use strict';

const Joi     = require('joi');
const mongoId = Joi.string().hex().length(24);

const sourceQuizItem = Joi.object({
  quiz:    mongoId.required().label('Quiz ID'),
  subject: mongoId.allow(null, '').optional().label('Subject ID'),
});

// ════════════════════════════════════════════════════
//  CREATE ASSIGNMENT
//  v12: quiz + level both optional (mixed mode allowed)
// ════════════════════════════════════════════════════
const createAssignmentSchema = Joi.object({
  // Single-subject: provide quiz + level
  // Mixed-subject:  provide sourceQuizzes (quiz+level both omitted/null)
  quiz:         mongoId.allow(null, '').optional().label('Quiz ID'),
  level:        Joi.number().integer().min(1).max(20).allow(null).optional().label('Level'),
  sourceQuizzes: Joi.array().items(sourceQuizItem).max(10).default([]).label('Source quizzes'),

  title: Joi.string().trim().min(3).max(120).required()
    .messages({ 'string.empty': 'Assignment title is required' }),
  description: Joi.string().trim().max(500).allow('').default(''),

  questions: Joi.array()
    .items(mongoId)
    .min(1)
    .max(100)
    .required()
    .messages({ 'array.min': 'Select at least 1 question' }),

  // ─── Audience ─────────────────────────────────────────────────
  assignedTo: Joi.string()
    .valid('all', 'specific', 'classes')
    .default('all'),

  specificStudents: Joi.when('assignedTo', {
    is:        'specific',
    then:      Joi.array().items(mongoId).min(1).required()
                 .messages({ 'array.min': 'Select at least 1 student' }),
    otherwise: Joi.array().items(mongoId).default([]),
  }),

  classGroups: Joi.when('assignedTo', {
    is:        'classes',
    then:      Joi.array().items(mongoId).min(1).required()
                 .messages({ 'array.min': 'Select at least 1 class' }),
    otherwise: Joi.array().items(mongoId).default([]),
  }),

  opensAt:  Joi.date().iso().allow(null).default(null),
  closesAt: Joi.date().iso().allow(null).default(null)
              .messages({ 'date.greater': 'Closing time must be after opening time' }),

  allowReAttempt: Joi.boolean().default(false),
  maxAttempts: Joi.when('allowReAttempt', {
    is:        true,
    then:      Joi.number().integer().min(2).max(10).default(2),
    otherwise: Joi.number().integer().valid(1).default(1),
  }),

  passingScorePct: Joi.number().integer().min(0).max(100).default(50),

  allowHints: Joi.boolean().default(true),
  customHintsAllowed: Joi.when('allowHints', {
    is:        true,
    then:      Joi.number().integer().min(0).max(10).allow(null).default(null),
    otherwise: Joi.number().integer().valid(0).default(0),
  }),
  mode: Joi.string().valid('practice', 'exam').default('exam'),

  college: mongoId.allow(null).default(null),
});

// ════════════════════════════════════════════════════
//  UPDATE ASSIGNMENT (draft only)
// ════════════════════════════════════════════════════
const updateAssignmentSchema = Joi.object({
  title:           Joi.string().trim().min(3).max(120),
  description:     Joi.string().trim().max(500).allow(''),
  questions:       Joi.array().items(mongoId).min(1).max(100),
  sourceQuizzes:   Joi.array().items(sourceQuizItem).max(10),

  assignedTo:       Joi.string().valid('all', 'specific', 'classes'),
  specificStudents: Joi.array().items(mongoId),
  classGroups:      Joi.array().items(mongoId),

  opensAt:         Joi.date().iso().allow(null),
  closesAt:        Joi.date().iso().allow(null),
  allowReAttempt:  Joi.boolean(),
  maxAttempts:     Joi.number().integer().min(1).max(10),
  passingScorePct: Joi.number().integer().min(0).max(100),

  allowHints:         Joi.boolean(),
  customHintsAllowed: Joi.number().integer().min(0).max(10).allow(null),
  mode:               Joi.string().valid('practice', 'exam'),

  college: mongoId.allow(null),
}).min(1);

// ════════════════════════════════════════════════════
//  PICKER QUERY (v12 REBUILT)
//  Accepts multiple subjectSlugs + optional search + filters
// ════════════════════════════════════════════════════
const pickerQuerySchema = Joi.object({
  // Legacy single-quiz picker (kept for backwards compat)
  quizId: mongoId.allow('', null).optional().label('Quiz ID'),
  level:  Joi.number().integer().min(1).max(20).allow(null).optional().label('Level'),

  // v12: multi-subject picker
  // Comma-separated subject slugs e.g. "psc-kerala,python,javascript"
  subjectSlugs: Joi.string().trim().max(500).allow('', null).optional()
    .label('Subject slugs (comma-separated)'),

  // Cross-subject search (truly searches all questions in DB)
  search: Joi.string().trim().max(200).allow('', null).optional().label('Search'),

  // Filters
  difficulty: Joi.string().valid('easy', 'medium', 'hard', 'all').default('all').label('Difficulty'),

  page:  Joi.number().integer().min(1).default(1),
  limit: Joi.number().integer().min(1).max(200).default(100),
});

// ════════════════════════════════════════════════════
//  ACTIVATE
// ════════════════════════════════════════════════════
const activateSchema = Joi.object({
  opensAt:  Joi.date().iso().allow(null).default(null),
  closesAt: Joi.date().iso().allow(null).default(null),
});

// ════════════════════════════════════════════════════
//  PERMIT RE-ATTEMPT
// ════════════════════════════════════════════════════
const permitReAttemptSchema = Joi.object({
  studentId: mongoId.required(),
});

// ════════════════════════════════════════════════════
//  LIST QUERY
// ════════════════════════════════════════════════════
const listAssignmentsSchema = Joi.object({
  status:       Joi.string().valid('draft', 'active', 'closed', 'all').default('all'),
  quizId:       mongoId.allow(''),
  classGroupId: mongoId.allow(''),
  page:         Joi.number().integer().min(1).default(1),
  limit:        Joi.number().integer().min(1).max(50).default(10),
});

// ════════════════════════════════════════════════════
//  PARAMS
// ════════════════════════════════════════════════════
const assignmentIdSchema = Joi.object({
  id: mongoId.required(),
});

module.exports = {
  createAssignmentSchema,
  updateAssignmentSchema,
  pickerQuerySchema,
  activateSchema,
  permitReAttemptSchema,
  listAssignmentsSchema,
  assignmentIdSchema,
};