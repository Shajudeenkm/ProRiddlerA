// aiRoutes.js — AI helper endpoints. Admin/teacher only.
// mutationLimiter prevents abuse (Groq free tier: 30 req/min).

'use strict';

const router = require('express').Router();
const { protect }        = require('../middleware/authMiddleware');
const { restrictTo }     = require('../middleware/adminMiddleware');
const { mutationLimiter } = require('../middleware/rateLimiter');
const { ROLES } = require('../utils/roles');

const {
  generateQuestionDetails,
  generateFullQuestion,
} = require('../controllers/aiController');

router.post(
  '/generate-question-details',
  protect,
  restrictTo(ROLES.TEACHER, ROLES.ADMIN),
  mutationLimiter,
  generateQuestionDetails
);

router.post(
  '/generate-full-question',
  protect,
  restrictTo(ROLES.TEACHER, ROLES.ADMIN),
  mutationLimiter,
  generateFullQuestion
);

module.exports = router;