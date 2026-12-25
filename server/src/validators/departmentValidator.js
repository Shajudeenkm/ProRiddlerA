// server/src/validators/departmentValidator.js

const Joi = require('joi');
const { DEPARTMENT_TYPES } = require('../models/Department');

const mongoId = Joi.string().hex().length(24);

/* ── Create Department ─────────────────────────────── */
const createDepartmentSchema = Joi.object({
  college:     mongoId.required(),
  name:        Joi.string().trim().min(2).max(100).required(),
  type:        Joi.string().valid(...DEPARTMENT_TYPES).required(),
  code:        Joi.string().trim().max(10).uppercase().allow('', null).optional(),
  description: Joi.string().trim().max(500).allow('', null).optional(),
  hodName:     Joi.string().trim().max(100).allow('', null).optional(),
  hodEmail:    Joi.string().trim().email().lowercase().allow('', null).optional(),
});

/* ── Update Department ─────────────────────────────── */
const updateDepartmentSchema = Joi.object({
  name:        Joi.string().trim().min(2).max(100).optional(),
  code:        Joi.string().trim().max(10).uppercase().allow('', null).optional(),
  description: Joi.string().trim().max(500).allow('', null).optional(),
  hodName:     Joi.string().trim().max(100).allow('', null).optional(),
  hodEmail:    Joi.string().trim().email().lowercase().allow('', null).optional(),
  isActive:    Joi.boolean().optional(),
  // type + college: immutable after creation
}).min(1);

/* ── List Departments ──────────────────────────────── */
const listDepartmentsSchema = Joi.object({
  college:  mongoId.optional(),
  type:     Joi.string().valid(...DEPARTMENT_TYPES).optional(),
  isActive: Joi.boolean().optional(),
  page:     Joi.number().integer().min(1).default(1),
  limit:    Joi.number().integer().min(1).max(100).default(20),
});

/* ── Department ID param ───────────────────────────── */
const departmentIdSchema = Joi.object({
  id: mongoId.required(),
});

module.exports = {
  createDepartmentSchema,
  updateDepartmentSchema,
  listDepartmentsSchema,
  departmentIdSchema,
};