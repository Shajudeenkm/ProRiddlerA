// server/src/validators/collegeValidator.js

const Joi = require('joi');

const mongoId = Joi.string().hex().length(24);

// ─── College category codes ───────────────────────────
const COLLEGE_CATEGORIES = {
  C: 'General College',
  E: 'Engineering College',
  P: 'Polytechnic',
  A: 'Arts & Science',
  G: 'Government College',
  M: 'Medical College',
  L: 'Law College',
  B: 'Business School',
};

// ─── Indian state codes (2-digit) ────────────────────
const STATE_CODES = {
  '01': 'Jammu & Kashmir',
  '02': 'Himachal Pradesh',
  '03': 'Punjab',
  '04': 'Chandigarh',
  '05': 'Uttarakhand',
  '06': 'Haryana',
  '07': 'Delhi',
  '08': 'Rajasthan',
  '09': 'Uttar Pradesh',
  '10': 'Bihar',
  '11': 'Sikkim',
  '12': 'Arunachal Pradesh',
  '13': 'Nagaland',
  '14': 'Manipur',
  '15': 'Mizoram',
  '16': 'Tripura',
  '17': 'Meghalaya',
  '18': 'Assam',
  '19': 'West Bengal',
  '20': 'Jharkhand',
  '21': 'Odisha',
  '22': 'Chhattisgarh',
  '23': 'Madhya Pradesh',
  '24': 'Gujarat',
  '25': 'Daman & Diu',
  '26': 'Dadra & Nagar Haveli',
  '27': 'Maharashtra',
  '28': 'Andhra Pradesh',
  '29': 'Karnataka',
  '30': 'Goa',
  '31': 'Tamil Nadu',
  '32': 'Kerala',
  '33': 'Lakshadweep',
  '34': 'Puducherry',
  '35': 'Andaman & Nicobar',
  '36': 'Telangana',
};

// ─── Existing schemas (unchanged) ────────────────────
const createCollegeSchema = Joi.object({
  name: Joi.string().trim().min(2).max(120).required()
    .messages({ 'string.empty': 'College name is required' }),
  category: Joi.string()
    .valid(...Object.keys(COLLEGE_CATEGORIES))
    .default('C'),
  stateCode: Joi.string()
    .pattern(/^\d{2}$/)
    .required()
    .messages({
      'string.pattern.base': 'State code must be 2 digits (e.g. 32 for Kerala)',
      'string.empty':        'State code is required',
    }),
  districtCode: Joi.string()
    .pattern(/^\d{2}$/)
    .required()
    .messages({
      'string.pattern.base': 'District code must be 2 digits',
      'string.empty':        'District code is required',
    }),
  address: Joi.object({
    city:    Joi.string().trim().max(80).default(''),
    state:   Joi.string().trim().max(80).default(''),
    country: Joi.string().trim().max(80).default('India'),
  }).default({}),
  contactEmail: Joi.string().trim().email().lowercase().allow('').default(''),
  contactPhone: Joi.string().trim().max(20).allow('').default(''),
  logoUrl:      Joi.string().trim().uri().allow('').default(''),
  websiteUrl:   Joi.string().trim().uri().allow('').default(''),
});

const updateCollegeSchema = Joi.object({
  name: Joi.string().trim().min(2).max(120),
  address: Joi.object({
    city:    Joi.string().trim().max(80),
    state:   Joi.string().trim().max(80),
    country: Joi.string().trim().max(80),
  }),
  contactEmail: Joi.string().trim().email().lowercase().allow(''),
  contactPhone: Joi.string().trim().max(20).allow(''),
  logoUrl:      Joi.string().trim().uri().allow(''),
  websiteUrl:   Joi.string().trim().uri().allow(''),
  isActive:     Joi.boolean(),
}).min(1);

const collegeIdSchema = Joi.object({
  id: mongoId.required(),
});

const listCollegesSchema = Joi.object({
  search:       Joi.string().trim().max(80).allow('').default(''),
  verified:     Joi.boolean(),
  category:     Joi.string().valid(...Object.keys(COLLEGE_CATEGORIES)),
  stateCode:    Joi.string().pattern(/^\d{2}$/),
  districtCode: Joi.string().pattern(/^\d{2}$/),
  page:         Joi.number().integer().min(1).default(1),
  limit:        Joi.number().integer().min(1).max(100).default(20),
});

const searchCollegeSchema = Joi.object({
  name:         Joi.string().trim().min(2).max(120).allow('').default(''),
  code:         Joi.string().trim().min(2).max(15).allow('').default(''),
  stateCode:    Joi.string().pattern(/^\d{2}$/).allow('').default(''),
  districtCode: Joi.string().pattern(/^\d{2}$/).allow('').default(''),
});

// ─── NEW schemas ──────────────────────────────────────

// POST /colleges/:id/join-request
const joinRequestSchema = Joi.object({
  message: Joi.string().trim().max(300).allow('').default(''),
});

// GET /colleges/:id/requests
const collegeRequestsQuerySchema = Joi.object({
  status: Joi.string().valid('pending', 'approved', 'rejected'),
  page:   Joi.number().integer().min(1).default(1),
  limit:  Joi.number().integer().min(1).max(100).default(20),
});

// GET /colleges/:id/students
const collegeStudentsQuerySchema = Joi.object({
  search:    Joi.string().trim().max(80).allow('').default(''),
  teacherId: mongoId,
  page:      Joi.number().integer().min(1).default(1),
  limit:     Joi.number().integer().min(1).max(100).default(20),
});

// POST /colleges/:id/invite-teacher
const inviteTeacherSchema = Joi.object({
  email: Joi.string().trim().email().lowercase().required()
    .messages({ 'string.empty': 'Email is required' }),
  name: Joi.string().trim().max(80).allow('').default(''),
});

module.exports = {
  createCollegeSchema,
  updateCollegeSchema,
  collegeIdSchema,
  listCollegesSchema,
  searchCollegeSchema,
  joinRequestSchema,
  collegeRequestsQuerySchema,
  collegeStudentsQuerySchema,
  inviteTeacherSchema,
  COLLEGE_CATEGORIES,
  STATE_CODES,
};