// client/src/services/questionService.js
//
// Session start + question reveal + verify + hint
// Milestone 4A: Accepts isSubject + uiLanguage + mode + questionCount
//
// v10 additions:
//   • checkActiveSession() — peek without consuming resume count
//   • discardSession()     — practice "Start Fresh"
//   • startSession()       — accepts opts.forceFresh
//
// v12 additions:
//   • searchQuestions()    — cross-subject global search
//   • reportQuestion()     — teacher reports a question issue
//   • getMyReports()       — teacher views their submitted reports

import api from './api';

export const questionService = {

  /**
   * Start a new quiz session (or resume existing).
   *
   * @param {string} identifier - language enum (legacy) OR subject slug (new)
   * @param {number} level
   * @param {object} opts
   *   - isSubject:     boolean (true = identifier is subject slug)
   *   - uiLanguage:    'en' | 'ml'
   *   - mode:          'practice' | 'championship'
   *   - questionCount: number (practice only) | null
   *   - assignmentId:  ObjectId | null
   *   - forceFresh:    boolean (practice "Start Fresh" — discards existing)
   */
  startSession: async (identifier, level, opts = {}) => {
    const payload = { level };

    if (opts.isSubject) {
      payload.subjectSlug = identifier;
    } else {
      payload.language = identifier;
    }

    if (opts.uiLanguage)    payload.uiLanguage    = opts.uiLanguage;
    if (opts.mode)          payload.mode          = opts.mode;
    if (opts.questionCount) payload.questionCount = opts.questionCount;
    if (opts.assignmentId)  payload.assignmentId  = opts.assignmentId;
    if (opts.forceFresh)    payload.forceFresh    = true;

    const res = await api.post('/questions/start', payload);
    return res.data.data;
  },

  /**
   * Peek at active session without consuming a resume.
   * Used by QuizList to show "Resume / Start Fresh" choice modal.
   *
   * @param {string} identifier - language OR subject slug
   * @param {number} level
   * @param {object} opts - { isSubject: boolean }
   * @returns {object} { hasActive, sessionId?, mode?, totalQuestions?,
   *                     answeredCount?, resumeCount?, ... }
   */
  checkActiveSession: async (identifier, level, opts = {}) => {
    const payload = { level };
    if (opts.isSubject) {
      payload.subjectSlug = identifier;
    } else {
      payload.language = identifier;
    }
    const res = await api.post('/questions/check-active', payload);
    return res.data.data;
  },

  /**
   * Discard a practice session (used for "Start Fresh" choice).
   * Throws 403 if session is championship/exam mode.
   */
  discardSession: async (sessionId) => {
    const res = await api.delete(`/questions/session/${sessionId}/discard`);
    return res.data.data;
  },

  getSession: async (sessionId) => {
    const res = await api.get(`/questions/session/${sessionId}`);
    return res.data.data;
  },

  abandonSession: async (sessionId) => {
    const res = await api.post(`/questions/session/${sessionId}/abandon`);
    return res.data.data;
  },

  useHint: async (questionId, sessionId) => {
    const res = await api.post(`/questions/${questionId}/hint`, { sessionId });
    return res.data.data;
  },

  verifyAnswer: async (questionId, sessionId, selected, timeTakenSec = 0) => {
    const res = await api.post(`/questions/${questionId}/verify`, {
      sessionId,
      selected,
      timeTakenSec,
    });
    return res.data.data;
  },

  /* ─── v12 NEW ─────────────────────────────────────────────────── */

  /**
   * Cross-subject global question search.
   * Used by: TeacherQuestionManager, AssignmentCreate picker (search mode)
   *
   * @param {object} opts
   *   - q:          string (min 2 chars, required)
   *   - quizId:     ObjectId (optional — restrict to one quiz)
   *   - difficulty: 'easy' | 'medium' | 'hard' (optional)
   *   - level:      number (optional)
   *   - page:       number (default 1)
   *   - limit:      number (default 20)
   * Returns: { questions[], total, pagination }
   * Each question includes: source, subjectName, subjectSlug, quizId
   */
  searchQuestions: async ({
    q,
    quizId,
    difficulty,
    level,
    page = 1,
    limit = 20,
  } = {}) => {
    const params = new URLSearchParams({ page, limit });
    if (q)          params.append('q',          q);
    if (quizId)     params.append('quizId',     quizId);
    if (difficulty && difficulty !== 'all') params.append('difficulty', difficulty);
    if (level)      params.append('level',      level);
    const res = await api.get(`/questions/search?${params}`);
    return res.data.data;
  },

  /**
   * Teacher reports a question issue.
   * Only one pending report per question per teacher allowed.
   *
   * @param {string} questionId - Master question ObjectId
   * @param {object} payload
   *   - category:    'wrong_answer' | 'typo' | 'outdated' | 'misleading' | 'other'
   *   - description: string (min 20, max 500)
   * Returns: { reportId, questionId, category, status: 'pending' }
   * Throws 409 if pending report already exists for this question
   */
  reportQuestion: async (questionId, { category, description } = {}) => {
    const res = await api.post(`/questions/${questionId}/report`, {
      category,
      description,
    });
    return res.data.data;
  },

  /**
   * Get teacher's own submitted question reports.
   * Used by: TeacherQuestionManager "My Reports" section,
   *          Profile "My Reports" tab (future)
   *
   * Returns: reports[] with populated question.title, question.level,
   *          question.quiz, status, adminNote, createdAt
   */
  getMyReports: async () => {
    const res = await api.get('/questions/my-reports');
    return res.data.data;
  },
};