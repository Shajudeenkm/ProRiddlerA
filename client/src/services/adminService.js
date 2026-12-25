// client/src/services/adminService.js

import api from './api';

export const adminService = {

  /* ─── User management ────────────────────────────── */

  listUsers: async ({ page = 1, limit = 20, role, search = '' } = {}) => {
    const params = new URLSearchParams({ page, limit });
    if (role)   params.append('role',   role);
    if (search) params.append('search', search);
    const res = await api.get(`/admin/users?${params}`);
    return res.data.data;
  },

  getUser: async (id) => {
    const res = await api.get(`/admin/users/${id}`);
    return res.data.data;
  },

  updateUser: async (id, updates) => {
    const res = await api.patch(`/admin/users/${id}`, updates);
    return res.data.data;
  },

  deleteUser: async (id) => {
    const res = await api.delete(`/admin/users/${id}`);
    return res.data;
  },

  /**
   * Send a notification asking the user to update their email address.
   * Used in UserManager → Edit modal → "Request Email Change" button.
   */
  requestEmailChange: async (id) => {
    const res = await api.post(`/admin/users/${id}/request-email-change`);
    return res.data;
  },

  /* ─── Quiz management ────────────────────────────── */

  createQuiz: async (payload) => {
    const res = await api.post('/quizzes', payload);
    return res.data.data;
  },

  updateQuiz: async (id, updates) => {
    const res = await api.patch(`/quizzes/${id}`, updates);
    return res.data.data;
  },

  deleteQuiz: async (id) => {
    const res = await api.delete(`/quizzes/${id}`);
    return res.data;
  },

  /* ─── Question management ────────────────────────── */

  listQuestions: async (language, level) => {
    const res = await api.get(`/questions/${language}/level/${level}`);
    return res.data.data;
  },

  getQuestion: async (id) => {
    const res = await api.get(`/questions/${id}`);
    return res.data.data;
  },

  createQuestion: async (payload) => {
    const res = await api.post('/questions', payload);
    return res.data.data;
  },

  updateQuestion: async (id, updates) => {
    const res = await api.patch(`/questions/${id}`, updates);
    return res.data.data;
  },

  deleteQuestion: async (id) => {
    const res = await api.delete(`/questions/${id}`);
    return res.data;
  },

  /* ─── Duplicate detection ────────────────────────── */

  checkDuplicate: async ({
    quizId, level, questionText, codeSnippet, title, excludeId,
  }) => {
    const res = await api.post('/questions/check-duplicate', {
      quizId, level, questionText, codeSnippet, title, excludeId,
    });
    return res.data.data;
  },

  scanDuplicates: async ({ quizId, level }) => {
    const res = await api.post('/questions/scan-duplicates', { quizId, level });
    return res.data.data;
  },

  /* ─── Question Report management (v12) ──────────── */

  /**
   * Get summary stats for question reports.
   * Used by Admin Dashboard attention strip + AdminQuestionReports page.
   * Returns: { pendingCount, byStatus, byCategory, total }
   */
  getReportStats: async () => {
    const res = await api.get('/admin/question-reports/stats');
    return res.data.data;
  },

  /**
   * List all question reports with filters.
   * @param {object} opts
   *   - status:     'all' | 'pending' | 'reviewed' | 'resolved' | 'dismissed'
   *   - category:   'all' | 'wrong_answer' | 'typo' | 'outdated' | 'misleading' | 'other'
   *   - questionId: ObjectId string (optional — filter by specific question)
   *   - page:       number (default 1)
   *   - limit:      number (default 20)
   * Returns: { reports[], pagination }
   */
  listReports: async ({
    status = 'all',
    category = 'all',
    questionId,
    page = 1,
    limit = 20,
  } = {}) => {
    const params = new URLSearchParams({ status, category, page, limit });
    if (questionId) params.append('questionId', questionId);
    const res = await api.get(`/admin/question-reports?${params}`);
    return res.data.data;
  },

  /**
   * Resolve (update status of) a question report.
   * @param {string} id          - Report ObjectId
   * @param {object} payload
   *   - status:    'reviewed' | 'resolved' | 'dismissed'
   *   - adminNote: string (optional, max 500)
   * Returns: updated report doc (populated)
   */
  resolveReport: async (id, { status, adminNote } = {}) => {
    const res = await api.patch(`/admin/question-reports/${id}`, {
      status,
      ...(adminNote ? { adminNote } : {}),
    });
    return res.data.data;
  },
};