// server/src/validators/batchValidator.js

const Joi = require('joi');

const mongoId = Joi.string().hex().length(24);

/* ── Create Batch ──────────────────────────────────── */
const createBatchSchema = Joi.object({
  program:        mongoId.required(),
  department:     mongoId.required(),
  college:        mongoId.required(),
  intakeYear:     Joi.number().integer().min(2000).max(2100).required(),
  // graduationYear auto-calculated if not provided: intakeYear + program.durationYears
  graduationYear: Joi.number().integer().min(2000).max(2110).optional(),
  strength:       Joi.number().integer().min(0).max(500).default(0),
  // Optionally create first ClassGroup (S1) immediately
  createFirstClass: Joi.boolean().default(true),
  // Name for the first ClassGroup (e.g. "CHE 2023 S1")
  firstClassName:   Joi.string().trim().max(100).allow('', null).optional(),
});

/* ── Update Batch ──────────────────────────────────── */
const updateBatchSchema = Joi.object({
  strength: Joi.number().integer().min(0).max(500).optional(),
  status:   Joi.string().valid('active', 'graduated', 'discontinued').optional(),
  // intakeYear, graduationYear, program: immutable
}).min(1);

/* ── List Batches ──────────────────────────────────── */
const listBatchesSchema = Joi.object({
  program:    mongoId.optional(),
  department: mongoId.optional(),
  college:    mongoId.optional(),
  status:     Joi.string().valid('active', 'graduated', 'discontinued').optional(),
  page:       Joi.number().integer().min(1).default(1),
  limit:      Joi.number().integer().min(1).max(100).default(20),
});

/* ── Batch ID param ────────────────────────────────── */
const batchIdSchema = Joi.object({
  id: mongoId.required(),
});

/* ── Add students to batch ─────────────────────────── */
const addStudentsSchema = Joi.object({
  // Array of student user IDs to add
  studentIds:       Joi.array().items(mongoId).min(1).max(200).required(),
  // Which semester they're joining at (lateral entry = 3, 5, etc.)
  joinedAtSemester: Joi.number().integer().min(1).max(14).default(1),
});

/* ── Update student roll/register number ───────────── */
const updateStudentSchema = Joi.object({
  rollNumber:     Joi.string().trim().max(20).allow('', null).optional(),
  registerNumber: Joi.string().trim().max(30).allow('', null).optional(),
  isActive:       Joi.boolean().optional(),
}).min(1);

/* ── Promote batch ─────────────────────────────────── */
const promoteBatchSchema = Joi.object({
  // Optional: custom name for the new ClassGroup
  // Defaults to: "{programCode} {intakeYear} S{newSemester}"
  newClassName:  Joi.string().trim().max(100).allow('', null).optional(),
  // Copy all active students to new ClassGroup? (default true)
  copyStudents:  Joi.boolean().default(true),
  // Archive the previous ClassGroup? (default true)
  archiveOld:    Joi.boolean().default(true),
});

/* ── Demote request (teacher) ──────────────────────── */
const demoteRequestSchema = Joi.object({
  classGroupId:   Joi.string().hex().length(24).required(),
  reason:         Joi.string().trim().min(10).max(500).required(),
  // Which semester to go back to (must be less than current)
  targetSemester: Joi.number().integer().min(1).required(),
});

/* ── Resolve demote request (college admin) ────────── */
const resolveDemoteSchema = Joi.object({
  action: Joi.string().valid('approve', 'reject').required(),
  // Optional reason for rejection
  reason: Joi.string().trim().max(300).allow('', null).optional(),
});

/* ── Demote request ID param ───────────────────────── */
const demoteReqIdSchema = Joi.object({
  id:    mongoId.required(),
  reqId: mongoId.required(),
});

module.exports = {
  createBatchSchema,
  updateBatchSchema,
  listBatchesSchema,
  batchIdSchema,
  addStudentsSchema,
  updateStudentSchema,
  promoteBatchSchema,
  demoteRequestSchema,
  resolveDemoteSchema,
  demoteReqIdSchema,
};