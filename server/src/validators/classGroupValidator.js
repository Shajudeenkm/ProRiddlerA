// server/src/validators/classGroupValidator.js

const Joi     = require('joi');
const mongoId = Joi.string().hex().length(24);

// ── Create class (Milestone 2.5+ enhanced) ───────────────────────
//   college can be:
//     null            → independent class (requires independentTeacher)
//     ObjectId string → use existing college
//     { _new: true, name, ... } → create college inline (handled in controller)
const createClassSchema = Joi.object({
  name: Joi.string().trim().min(2).max(100).required()
    .messages({ 'string.empty': 'Class name is required' }),
  description:  Joi.string().trim().max(300).allow('').default(''),
  semester:     Joi.string().trim().max(30).allow('').default(''),
  academicYear: Joi.string().trim().max(20).allow('').default(''),
  // college: either an ObjectId, null, OR an inline-create object
  college:      Joi.alternatives().try(
    mongoId,
    Joi.valid(null),
    Joi.object({
      _new:         Joi.boolean().valid(true).required(),
      name:         Joi.string().trim().min(2).max(120).required(),
      category:     Joi.string().valid('C','E','P','A','G','M','L','B').default('C'),
      stateCode:    Joi.string().trim().length(2).optional(),
      districtCode: Joi.string().trim().length(2).optional(),
      city:         Joi.string().trim().max(60).allow('').default(''),
      state:        Joi.string().trim().max(60).allow('').default(''),
      contactEmail: Joi.string().trim().email().allow('').default(''),
      websiteUrl:   Joi.string().trim().uri().allow('').default(''),
    }),
  ).default(null),
});

// ── Update class ──────────────────────────────────────────────────
const updateClassSchema = Joi.object({
  name:         Joi.string().trim().min(2).max(100),
  description:  Joi.string().trim().max(300).allow(''),
  semester:     Joi.string().trim().max(30).allow(''),
  academicYear: Joi.string().trim().max(20).allow(''),
}).min(1);

// ── Add students (bulk) ───────────────────────────────────────────
const addStudentsSchema = Joi.object({
  studentIds: Joi.array()
    .items(mongoId)
    .min(1)
    .max(100)
    .required()
    .messages({ 'array.min': 'Select at least 1 student' }),
});

// ── Add / remove co-teacher ───────────────────────────────────────
const coTeacherSchema = Joi.object({
  teacherId: mongoId.required(),
});

// ── Promote class ─────────────────────────────────────────────────
const promoteSchema = Joi.object({
  newName:       Joi.string().trim().min(2).max(100).required()
    .messages({ 'string.empty': 'New class name is required' }),
  newSemester:   Joi.string().trim().max(30).allow('').default(''),
  academicYear:  Joi.string().trim().max(20).allow('').default(''),
  archiveOld:    Joi.boolean().default(true),
  copyStudents:  Joi.boolean().default(true),
});

// ── List query ────────────────────────────────────────────────────
// FIX (Bug 30): raised limit cap 50 → 200 so AssignmentCreate
//   can fetch full class roster (limit: 100) in one request
const listClassesSchema = Joi.object({
  status: Joi.string().valid('active', 'archived', 'all').default('active'),
  page:   Joi.number().integer().min(1).default(1),
  limit:  Joi.number().integer().min(1).max(200).default(20),
});

// ── ID param ──────────────────────────────────────────────────────
const classIdSchema = Joi.object({
  id: mongoId.required(),
});

// ── ID + userId param ─────────────────────────────────────────────
const classUserSchema = Joi.object({
  id:     mongoId.required(),
  userId: mongoId.required(),
});

module.exports = {
  createClassSchema,
  updateClassSchema,
  addStudentsSchema,
  coTeacherSchema,
  promoteSchema,
  listClassesSchema,
  classIdSchema,
  classUserSchema,
};