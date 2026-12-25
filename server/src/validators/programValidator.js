// server/src/validators/programValidator.js

const Joi = require('joi');

const mongoId = Joi.string().hex().length(24);

/* ── Create Program ────────────────────────────────── */
const createProgramSchema = Joi.object({
  department:     mongoId.required(),
  college:        mongoId.required(),
  name:           Joi.string().trim().min(2).max(150).required(),
  code:           Joi.string().trim().max(10).uppercase().allow('', null).optional(),
  description:    Joi.string().trim().max(500).allow('', null).optional(),
  durationYears:  Joi.number().integer().min(1).max(7).required(),
  // totalSemesters defaults to durationYears * 2 if not provided
  totalSemesters: Joi.number().integer().min(1).max(14).optional(),
});

/* ── Update Program ────────────────────────────────── */
const updateProgramSchema = Joi.object({
  name:           Joi.string().trim().min(2).max(150).optional(),
  code:           Joi.string().trim().max(10).uppercase().allow('', null).optional(),
  description:    Joi.string().trim().max(500).allow('', null).optional(),
  durationYears:  Joi.number().integer().min(1).max(7).optional(),
  totalSemesters: Joi.number().integer().min(1).max(14).optional(),
  isActive:       Joi.boolean().optional(),
  // department + college: immutable
}).min(1);

/* ── List Programs ─────────────────────────────────── */
const listProgramsSchema = Joi.object({
  department: mongoId.optional(),
  college:    mongoId.optional(),
  isActive:   Joi.boolean().optional(),
  page:       Joi.number().integer().min(1).default(1),
  limit:      Joi.number().integer().min(1).max(100).default(20),
});

/* ── Program ID param ──────────────────────────────── */
const programIdSchema = Joi.object({
  id: mongoId.required(),
});

module.exports = {
  createProgramSchema,
  updateProgramSchema,
  listProgramsSchema,
  programIdSchema,
};