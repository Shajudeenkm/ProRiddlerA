// server/src/routes/quizRoutes.js

'use strict';

const router = require('express').Router();
const Joi    = require('joi');

const quizCtrl = require('../controllers/quizController');
const validate = require('../middleware/validateRequest');
const { protect, optionalAuth } = require('../middleware/authMiddleware');
const { restrictTo } = require('../middleware/adminMiddleware');
const { ROLES } = require('../utils/roles');
const {
  createQuizSchema,
  updateQuizSchema,
  quizIdParamSchema,
  languageParamSchema,
} = require('../validators/quizValidator');

// ────────────────────────────────────────────────────
// Subject slug param validator (inline — only used here)
// Matches "psc-kerala", "dsa-interview-prep" etc.
// ────────────────────────────────────────────────────
const subjectSlugParamSchema = Joi.object({
  slug: Joi.string()
    .lowercase()
    .trim()
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
    .max(120)
    .required(),
});

// ════════════════════════════════════════════════════
//  Mounted at: /api/quizzes
// ════════════════════════════════════════════════════

// ─── Public reads (optionalAuth lets admins see drafts) ───
router.get('/', optionalAuth, quizCtrl.listQuizzes);

// NEW Milestone 4A — fetch quiz by subject slug
// LITERAL before PARAM: /by-subject/:slug comes BEFORE /:language
router.get(
  '/by-subject/:slug',
  optionalAuth,
  validate(subjectSlugParamSchema, { source: 'params' }),
  quizCtrl.getQuizBySubjectSlug
);

// LEGACY — fetch quiz by language enum
router.get(
  '/:language',
  optionalAuth,
  validate(languageParamSchema, { source: 'params' }),
  quizCtrl.getQuizByLanguage
);

// ─── Admin writes ─────────────────────────────────────
router.post(
  '/',
  protect,
  restrictTo(ROLES.ADMIN),
  validate(createQuizSchema),
  quizCtrl.createQuiz
);

router.patch(
  '/:id',
  protect,
  restrictTo(ROLES.ADMIN),
  validate(quizIdParamSchema, { source: 'params' }),
  validate(updateQuizSchema),
  quizCtrl.updateQuiz
);

router.delete(
  '/:id',
  protect,
  restrictTo(ROLES.ADMIN),
  validate(quizIdParamSchema, { source: 'params' }),
  quizCtrl.deleteQuiz
);

module.exports = router;