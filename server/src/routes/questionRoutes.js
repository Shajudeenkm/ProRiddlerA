// server/src/routes/questionRoutes.js
//
// v12 additions:
//   POST /:id/report      — teacher reports a question
//   GET  /my-reports      — teacher sees their submitted reports
//   GET  /search          — global question search (picker cross-subject)

'use strict';

const express = require('express');
const router  = express.Router();

const { protect, optionalAuth }  = require('../middleware/authMiddleware');
const { restrictTo }             = require('../middleware/adminMiddleware');
const { mutationLimiter }        = require('../middleware/rateLimiter');
const validate                   = require('../middleware/validateRequest');

const {
  questionIdParamSchema,
  sessionIdParamSchema,
  languageLevelParamSchema,
  startSessionSchema,
  checkActiveSessionSchema,
  createQuestionSchema,
  updateQuestionSchema,
  verifyAnswerSchema,
  useHintSchema,
  reorderQuestionsSchema,
  listQuestionsQuerySchema,
  questionSearchSchema,
  reportQuestionSchema,
} = require('../validators/questionValidator');

const {
  getQuestionsByLevel,
  getQuestionById,
  searchQuestions,
  createQuestion,
  updateQuestion,
  deleteQuestion,
  reorderQuestions,
  useHint,
  verifyAnswer,
  checkDuplicate,
  scanDuplicates,
  reportQuestion,
  getMyReports,
} = require('../controllers/questionController');

const {
  startSession,
  checkActiveSession,
  discardSession,
  getSession,
  abandonSession,
} = require('../controllers/sessionController');

const { ROLES } = require('../utils/roles');

// ─── LITERALS FIRST (Express 5 — never change order) ─────────────────────────

// Session routes
router.post('/start',
  protect,
  validate(startSessionSchema),
  startSession
);

router.post('/check-active',
  protect,
  validate(checkActiveSessionSchema),
  checkActiveSession
);

router.get('/session/:sessionId',
  protect,
  validate(sessionIdParamSchema, { source: 'params' }),
  getSession
);

router.post('/session/:sessionId/abandon',
  protect,
  mutationLimiter,
  validate(sessionIdParamSchema, { source: 'params' }),
  abandonSession
);

router.delete('/session/:sessionId/discard',
  protect,
  validate(sessionIdParamSchema, { source: 'params' }),
  discardSession
);

// Duplicate check + scan
router.post('/check-duplicate',
  protect,
  restrictTo(ROLES.TEACHER, ROLES.ADMIN),
  checkDuplicate
);

router.post('/scan-duplicates',
  protect,
  restrictTo(ROLES.TEACHER, ROLES.ADMIN),
  scanDuplicates
);

// Reorder
router.patch('/reorder',
  protect,
  restrictTo(ROLES.TEACHER, ROLES.ADMIN),
  validate(reorderQuestionsSchema),
  reorderQuestions
);

// v12: Global search (BEFORE /:id)
router.get('/search',
  protect,
  restrictTo(ROLES.TEACHER, ROLES.ADMIN),
  validate(questionSearchSchema, { source: 'query' }),
  searchQuestions
);

// v12: My submitted reports (BEFORE /:id)
router.get('/my-reports',
  protect,
  restrictTo(ROLES.TEACHER, ROLES.ADMIN),
  getMyReports
);

// Public reads
router.get('/:language/level/:level',
  optionalAuth,
  validate(languageLevelParamSchema, { source: 'params' }),
  validate(listQuestionsQuerySchema,  { source: 'query'  }),
  getQuestionsByLevel
);

router.get('/:id',
  protect,
  validate(questionIdParamSchema, { source: 'params' }),
  getQuestionById
);

// Hint + verify
router.post('/:id/hint',
  protect,
  mutationLimiter,
  validate(questionIdParamSchema, { source: 'params' }),
  validate(useHintSchema),
  useHint
);

router.post('/:id/verify',
  protect,
  mutationLimiter,
  validate(questionIdParamSchema, { source: 'params' }),
  validate(verifyAnswerSchema),
  verifyAnswer
);

// v12: Report question (AFTER /:id/hint + /:id/verify — same :id param prefix, distinct suffix)
router.post('/:id/report',
  protect,
  mutationLimiter,
  restrictTo(ROLES.TEACHER, ROLES.ADMIN),
  validate(questionIdParamSchema, { source: 'params' }),
  validate(reportQuestionSchema),
  reportQuestion
);

// Teacher + Admin writes
router.post('/',
  protect,
  restrictTo(ROLES.TEACHER, ROLES.ADMIN),
  validate(createQuestionSchema),
  createQuestion
);

router.patch('/:id',
  protect,
  restrictTo(ROLES.TEACHER, ROLES.ADMIN),
  validate(questionIdParamSchema, { source: 'params' }),
  validate(updateQuestionSchema),
  updateQuestion
);

router.delete('/:id',
  protect,
  restrictTo(ROLES.TEACHER, ROLES.ADMIN),
  validate(questionIdParamSchema, { source: 'params' }),
  deleteQuestion
);

module.exports = router;