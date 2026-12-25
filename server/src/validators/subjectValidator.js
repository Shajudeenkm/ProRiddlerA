// server/src/validators/subjectValidator.js

'use strict';

const Joi = require('joi');
const { SUBJECT_CATEGORIES, SUBJECT_DIFFICULTY, TARGET_ROLES } = require('../models/Subject');

const slugRegex = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

const createSubjectSchema = Joi.object({
  name:        Joi.string().trim().min(2).max(100).required(),
  slug:        Joi.string().lowercase().trim().regex(slugRegex).max(120).optional(),
  description: Joi.string().trim().max(500).allow('').optional(),
  iconUrl:     Joi.string().uri({ allowRelative: true }).allow('').optional(),
  category:    Joi.string().valid(...SUBJECT_CATEGORIES).required(),
  uiLanguages: Joi.array().items(Joi.string().valid('en', 'ml')).min(1).max(2).default(['en']),
  difficulty:  Joi.string().valid(...SUBJECT_DIFFICULTY).default('mixed'),
  linkedQuiz:  Joi.string().hex().length(24).allow(null).optional(),
  targetRoles: Joi.array().items(Joi.string().valid(...TARGET_ROLES)).default(['all']),
  tags:        Joi.array().items(Joi.string().trim().max(40)).max(20).default([]),
  sortOrder:   Joi.number().integer().min(0).max(999).default(99),
  isActive:    Joi.boolean().default(true),
});

const updateSubjectSchema = Joi.object({
  name:        Joi.string().trim().min(2).max(100),
  description: Joi.string().trim().max(500).allow(''),
  iconUrl:     Joi.string().uri({ allowRelative: true }).allow(''),
  category:    Joi.string().valid(...SUBJECT_CATEGORIES),
  uiLanguages: Joi.array().items(Joi.string().valid('en', 'ml')).min(1).max(2),
  difficulty:  Joi.string().valid(...SUBJECT_DIFFICULTY),
  linkedQuiz:  Joi.string().hex().length(24).allow(null),
  targetRoles: Joi.array().items(Joi.string().valid(...TARGET_ROLES)),
  tags:        Joi.array().items(Joi.string().trim().max(40)).max(20),
  sortOrder:   Joi.number().integer().min(0).max(999),
  isActive:    Joi.boolean(),
}).min(1);

const approveSubjectSchema = Joi.object({
  isApproved: Joi.boolean().required(),
});

const listSubjectsQuerySchema = Joi.object({
  category:   Joi.string().valid(...SUBJECT_CATEGORIES),
  isActive:   Joi.boolean(),
  isApproved: Joi.boolean(),
  targetRole: Joi.string().valid(...TARGET_ROLES),
  search:     Joi.string().trim().max(100).allow(''),
  page:       Joi.number().integer().min(1).default(1),
  limit:      Joi.number().integer().min(1).max(100).default(50),
});

const subjectIdParamSchema = Joi.object({
  id: Joi.string().hex().length(24).required(),
});

module.exports = {
  createSubjectSchema,
  updateSubjectSchema,
  approveSubjectSchema,
  listSubjectsQuerySchema,
  subjectIdParamSchema,
};