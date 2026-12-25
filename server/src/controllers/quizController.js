// server/src/controllers/quizController.js

'use strict';

const Quiz         = require('../models/Quiz');
const Question     = require('../models/Question');
const Subject      = require('../models/Subject');
const ApiError     = require('../utils/apiError');
const ApiResponse  = require('../utils/apiResponse');
const asyncHandler = require('../utils/asyncHandler');
const { ROLES }    = require('../utils/roles');

// ════════════════════════════════════════════════════
//  Quiz Controller — list / get / create / update / delete
//
//  Milestone 4A changes:
//   • Quiz can now be created via `subject` ref OR `language` enum
//   • createQuiz auto-links Subject.linkedQuiz when subject provided
//   • New endpoint: getQuizBySubjectSlug for /quiz/:slug routes
//   • deleteQuiz un-links Subject.linkedQuiz if applicable
// ════════════════════════════════════════════════════

// ─── GET /api/quizzes ─────────────────────────────────
// Public — returns published quizzes only (or all for admin)
const listQuizzes = asyncHandler(async (req, res) => {
  const isPrivileged =
    req.user && [ROLES.ADMIN, ROLES.TEACHER].includes(req.user.role);

  const filter = isPrivileged ? {} : { isPublished: true };

  const quizzes = await Quiz.find(filter)
    .populate('subject', 'name slug category uiLanguages iconUrl')
    .sort({ displayName: 1 })
    .lean();

  res.json(new ApiResponse(200, { quizzes, count: quizzes.length }, 'OK'));
});

// ─── GET /api/quizzes/:language ───────────────────────
// LEGACY — fetch quiz by language enum (e.g., 'python')
// Kept for backwards compat with existing /quiz/:lang routes
const getQuizByLanguage = asyncHandler(async (req, res) => {
  const { language } = req.params;
  const quiz = await Quiz.findOne({ language })
    .populate('subject', 'name slug category uiLanguages iconUrl')
    .lean();

  if (!quiz) throw new ApiError(404, `Quiz '${language}' not found`);

  const isPrivileged =
    req.user && [ROLES.ADMIN, ROLES.TEACHER].includes(req.user.role);

  if (!quiz.isPublished && !isPrivileged) {
    throw new ApiError(404, `Quiz '${language}' not available yet`);
  }

  // Live question count
  quiz.totalQuestions = await Question.countDocuments({
    quiz:     quiz._id,
    isActive: true,
  });

  res.json(new ApiResponse(200, { quiz }, 'OK'));
});

// ─── GET /api/quizzes/by-subject/:slug ────────────────
// NEW — fetch quiz via Subject slug (e.g., 'psc-kerala', 'dsa-interview-prep')
// Used by frontend for /quiz/:slug routes when subject is used
const getQuizBySubjectSlug = asyncHandler(async (req, res) => {
  const { slug } = req.params;

  const subject = await Subject.findOne({ slug, isActive: true })
    .populate('linkedQuiz')
    .lean();

  if (!subject) throw new ApiError(404, `Subject '${slug}' not found`);

  if (!subject.linkedQuiz) {
    throw new ApiError(404, `No quiz available for '${subject.name}' yet`);
  }

  const quiz = subject.linkedQuiz;

  const isPrivileged =
    req.user && [ROLES.ADMIN, ROLES.TEACHER].includes(req.user.role);

  if (!quiz.isPublished && !isPrivileged) {
    throw new ApiError(404, `Quiz '${subject.name}' not available yet`);
  }

  // Attach subject info + live question count
  quiz.subject = {
    _id:         subject._id,
    name:        subject.name,
    slug:        subject.slug,
    category:    subject.category,
    uiLanguages: subject.uiLanguages,
    iconUrl:     subject.iconUrl,
  };
  quiz.totalQuestions = await Question.countDocuments({
    quiz:     quiz._id,
    isActive: true,
  });

  res.json(new ApiResponse(200, { quiz }, 'OK'));
});

// ─── POST /api/quizzes ────────────────────────────────
// Admin only — create new quiz
// Body: { language } OR { subject } (Joi.xor enforces exactly one)
const createQuiz = asyncHandler(async (req, res) => {
  if (!req.user) throw new ApiError(401, 'Not authenticated');

  const { language, subject: subjectId } = req.body;

  // ── Path 1: Subject-based quiz creation ──
  if (subjectId) {
    const subject = await Subject.findById(subjectId);
    if (!subject) throw new ApiError(404, 'Subject not found');

    // Can't create a second quiz for a subject that already has one
    if (subject.linkedQuiz) {
      throw new ApiError(409,
        `Subject "${subject.name}" already has a linked quiz. Edit the existing quiz instead.`
      );
    }

    const quiz = await Quiz.create({
      ...req.body,
      language:  undefined,    // explicit: no language
      subject:   subject._id,
      createdBy: req.user._id,
    });

    // Auto-link subject → quiz
    subject.linkedQuiz = quiz._id;
    await subject.save();

    return res.status(201).json(new ApiResponse(201, { quiz }, 'Quiz created and linked to subject'));
  }

  // ── Path 2: Language-based quiz creation (legacy) ──
  const existing = await Quiz.findOne({ language });
  if (existing) {
    throw new ApiError(409, `Quiz for '${language}' already exists`);
  }

  const quiz = await Quiz.create({
    ...req.body,
    subject:   undefined,     // explicit: no subject
    createdBy: req.user._id,
  });

  res.status(201).json(new ApiResponse(201, { quiz }, 'Quiz created'));
});

// ─── PATCH /api/quizzes/:id ───────────────────────────
// Admin only — update quiz metadata
// Cannot change language or subject after creation
const updateQuiz = asyncHandler(async (req, res) => {
  if (!req.user) throw new ApiError(401, 'Not authenticated');

  const quiz = await Quiz.findById(req.params.id);
  if (!quiz) throw new ApiError(404, 'Quiz not found');

  // Strip immutable fields (already protected by validator, defensive layer)
  delete req.body.language;
  delete req.body.subject;

  Object.assign(quiz, req.body, { updatedBy: req.user._id });
  await quiz.save();

  res.json(new ApiResponse(200, { quiz }, 'Quiz updated'));
});

// ─── DELETE /api/quizzes/:id ──────────────────────────
// Admin only — soft delete (unpublish) if questions exist
// Hard delete + unlink subject if no questions
const deleteQuiz = asyncHandler(async (req, res) => {
  if (!req.user) throw new ApiError(401, 'Not authenticated');

  const quiz = await Quiz.findById(req.params.id);
  if (!quiz) throw new ApiError(404, 'Quiz not found');

  const linkedQuestions = await Question.countDocuments({ quiz: quiz._id });

  if (linkedQuestions === 0) {
    // Unlink from subject if applicable
    if (quiz.subject) {
      await Subject.findByIdAndUpdate(quiz.subject, { linkedQuiz: null });
    }
    await quiz.deleteOne();
    return res.json(new ApiResponse(200, null, 'Quiz permanently deleted'));
  }

  quiz.isPublished = false;
  quiz.updatedBy   = req.user._id;
  await quiz.save();

  res.json(
    new ApiResponse(
      200,
      { quiz, linkedQuestions },
      `Quiz unpublished (kept because ${linkedQuestions} questions reference it)`
    )
  );
});

module.exports = {
  listQuizzes,
  getQuizByLanguage,
  getQuizBySubjectSlug,
  createQuiz,
  updateQuiz,
  deleteQuiz,
};