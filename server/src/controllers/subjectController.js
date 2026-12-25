// server/src/controllers/subjectController.js
//
// v12 fixes:
//   BUG A: wrap query params in sanitizeQuery() for consistency + XSS safety
//   BUG B: difficulty default changed from 'mixed' → 'intermediate'
//          ('mixed' is not a valid Subject model enum value)
//   BUG C: removed subject.updatedBy (field does not exist on Subject model)

'use strict';

const Subject           = require('../models/Subject');
const asyncHandler      = require('../utils/asyncHandler');
const ApiResponse       = require('../utils/apiResponse');
const ApiError          = require('../utils/apiError');
const { sanitizeQuery } = require('../middleware/sanitizeInput');

// ════════════════════════════════════════════════════
//  LIST SUBJECTS
//  GET /api/v1/subjects
//  Public — guests + all users see approved+active
//  Admin sees all (including unapproved)
// ════════════════════════════════════════════════════
const listSubjects = asyncHandler(async (req, res) => {
  // BUG A FIX: sanitize query params before use
  const q = sanitizeQuery(req.validatedQuery || {});

  const {
    category,
    isActive,
    isApproved,
    targetRole,
    search,
  } = q;

  const page  = q.page  || 1;
  const limit = q.limit || 50;

  const isAdmin = req.user?.role === 'admin';

  const filter = {};

  if (!isAdmin) {
    filter.isActive   = true;
    filter.isApproved = true;
  } else {
    if (isActive   !== undefined) filter.isActive   = isActive;
    if (isApproved !== undefined) filter.isApproved = isApproved;
  }

  if (category)   filter.category    = category;
  if (targetRole) filter.targetRoles = { $in: [targetRole, 'all'] };

  if (search?.trim()) {
    // search already sanitized by sanitizeQuery — safe to use in regex
    const escaped = search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const rx      = new RegExp(escaped, 'i');
    filter.$or    = [{ name: rx }, { description: rx }, { tags: rx }];
  }

  const skip  = (page - 1) * limit;
  const total = await Subject.countDocuments(filter);

  const subjects = await Subject
    .find(filter)
    .sort({ sortOrder: 1, name: 1 })
    .skip(skip)
    .limit(limit)
    .populate('linkedQuiz', 'totalLevels questionsPerLevel totalAttempts averageScorePct isPublished language')
    .populate('createdBy',  'name')
    .lean({ virtuals: true });

  res.status(200).json(new ApiResponse(200, {
    subjects,
    pagination: {
      total,
      page,
      limit,
      pages: Math.ceil(total / limit),
    },
  }, 'OK'));
});

// ════════════════════════════════════════════════════
//  GET SINGLE SUBJECT
//  GET /api/v1/subjects/:id
// ════════════════════════════════════════════════════
const getSubject = asyncHandler(async (req, res) => {
  const subject = await Subject
    .findById(req.params.id)
    .populate('linkedQuiz',  'totalLevels questionsPerLevel totalAttempts averageScorePct isPublished language')
    .populate('createdBy',   'name avatarUrl')
    .populate('requestedBy', 'name email')
    .populate('approvedBy',  'name')
    .lean({ virtuals: true });

  if (!subject) throw new ApiError(404, 'Subject not found');

  const isAdmin = req.user?.role === 'admin';
  if (!subject.isActive || !subject.isApproved) {
    if (!isAdmin) throw new ApiError(404, 'Subject not found');
  }

  res.status(200).json(new ApiResponse(200, { subject }, 'OK'));
});

// ════════════════════════════════════════════════════
//  CREATE SUBJECT (admin only)
// ════════════════════════════════════════════════════
const createSubject = asyncHandler(async (req, res) => {
  const {
    name, slug, description, iconUrl,
    category, uiLanguages, difficulty,
    linkedQuiz, targetRoles, tags,
    sortOrder, isActive,
  } = req.body;

  const existing = await Subject.findOne({
    name: { $regex: new RegExp(`^${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i') },
  });
  if (existing) throw new ApiError(409, 'A subject with this name already exists');

  const subject = await Subject.create({
    name,
    slug,
    description,
    iconUrl,
    category,
    uiLanguages:  uiLanguages  || ['en'],
    // BUG B FIX: 'mixed' is not a valid Subject model enum value
    // Valid values: beginner | intermediate | advanced
    difficulty:   difficulty   || 'intermediate',
    linkedQuiz:   linkedQuiz   || null,
    targetRoles:  targetRoles  || ['all'],
    tags:         tags         || [],
    sortOrder:    sortOrder    ?? 99,
    isActive:     isActive     ?? true,
    isApproved:   true,
    requestedBy:  null,
    createdBy:    req.user._id,
  });

  res.status(201).json(new ApiResponse(201, { subject }, 'Subject created'));
});

// ════════════════════════════════════════════════════
//  REQUEST SUBJECT (teacher+)
// ════════════════════════════════════════════════════
const requestSubject = asyncHandler(async (req, res) => {
  const { name, description, category, uiLanguages, tags } = req.body;

  const existing = await Subject.findOne({
    name: { $regex: new RegExp(`^${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i') },
  });
  if (existing) {
    throw new ApiError(409, 'A subject with this name already exists or is pending approval');
  }

  const subject = await Subject.create({
    name,
    description,
    category,
    uiLanguages: uiLanguages || ['en'],
    tags:        tags        || [],
    isApproved:  false,
    isActive:    false,
    requestedBy: req.user._id,
    createdBy:   req.user._id,
  });

  res.status(201).json(new ApiResponse(201,
    { subject },
    'Subject request submitted. An admin will review it shortly.'
  ));
});

// ════════════════════════════════════════════════════
//  UPDATE SUBJECT (admin only)
// ════════════════════════════════════════════════════
const updateSubject = asyncHandler(async (req, res) => {
  const subject = await Subject.findById(req.params.id);
  if (!subject) throw new ApiError(404, 'Subject not found');

  if (req.body.name && req.body.name !== subject.name) {
    const collision = await Subject.findOne({
      name: { $regex: new RegExp(`^${req.body.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i') },
      _id:  { $ne: subject._id },
    });
    if (collision) throw new ApiError(409, 'A subject with this name already exists');
  }

  const allowed = [
    'name', 'description', 'iconUrl', 'category',
    'uiLanguages', 'difficulty', 'linkedQuiz',
    'targetRoles', 'tags', 'sortOrder', 'isActive',
  ];

  for (const key of allowed) {
    if (req.body[key] !== undefined) subject[key] = req.body[key];
  }

  // BUG C FIX: removed subject.updatedBy = req.user._id
  // Subject model has no updatedBy field — silent dead code removed

  await subject.save();

  res.status(200).json(new ApiResponse(200, { subject }, 'Subject updated'));
});

// ════════════════════════════════════════════════════
//  APPROVE / REJECT SUBJECT (admin only)
// ════════════════════════════════════════════════════
const approveSubject = asyncHandler(async (req, res) => {
  const subject = await Subject.findById(req.params.id);
  if (!subject) throw new ApiError(404, 'Subject not found');

  const { isApproved } = req.body;

  subject.isApproved = isApproved;
  subject.isActive   = isApproved;
  subject.approvedBy = isApproved ? req.user._id : null;
  subject.approvedAt = isApproved ? new Date()   : null;

  await subject.save();

  const msg = isApproved
    ? 'Subject approved and activated'
    : 'Subject rejected and deactivated';

  res.status(200).json(new ApiResponse(200, { subject }, msg));
});

// ════════════════════════════════════════════════════
//  DELETE SUBJECT (admin only — soft)
// ════════════════════════════════════════════════════
const deleteSubject = asyncHandler(async (req, res) => {
  const subject = await Subject.findById(req.params.id);
  if (!subject) throw new ApiError(404, 'Subject not found');

  subject.isActive = false;
  await subject.save();

  res.status(200).json(new ApiResponse(200, {}, 'Subject deactivated'));
});

module.exports = {
  listSubjects,
  getSubject,
  createSubject,
  requestSubject,
  updateSubject,
  approveSubject,
  deleteSubject,
};