// client/src/services/assignmentService.js
//
// v12 changes:
//   • getPickerQuestions() fully rebuilt — multi-subject + search support
//   • create() — quiz/level now optional (mixed assignments)
//   • getMine() — isMixed flag in response (no change needed client-side)

import api from './api';

export const assignmentService = {

  /* ─── Teacher: List & filter ────────────────────────────────────── */

  list: async ({ status = 'all', page = 1, limit = 10, classGroupId, quizId } = {}) => {
    const params = new URLSearchParams({ status, page, limit });
    if (classGroupId) params.append('classGroupId', classGroupId);
    if (quizId)       params.append('quizId',       quizId);
    const res = await api.get(`/assignments?${params}`);
    return res.data.data;
  },

  get: async (id) => {
    const res = await api.get(`/assignments/${id}`);
    return res.data.data;
  },

  /* ─── Create / Update / Delete ──────────────────────────────────── */

  /**
   * Create a new assignment (always starts as draft).
   *
   * Single-subject payload:
   *   { quiz: ObjectId, level: 1, title, questions: [...], ... }
   *
   * Mixed-subject payload (v12):
   *   { quiz: null, level: null, title, questions: [...],
   *     sourceQuizzes: [{ quiz, subject }], ... }
   *
   * @param {object} data - assignment payload
   */
  create: async (data) => {
    const res = await api.post('/assignments', data);
    return res.data.data;
  },

  /**
   * Update a draft assignment.
   * status must be 'draft' — active/closed assignments cannot be edited.
   */
  update: async (id, data) => {
    const res = await api.patch(`/assignments/${id}`, data);
    return res.data.data;
  },

  /** Delete a draft assignment (hard delete). */
  delete: async (id) => {
    const res = await api.delete(`/assignments/${id}`);
    return res.data.data;
  },

  /* ─── Lifecycle ─────────────────────────────────────────────────── */

  activate: async (id, data = {}) => {
    const res = await api.patch(`/assignments/${id}/activate`, data);
    return res.data.data;
  },

  close: async (id) => {
    const res = await api.patch(`/assignments/${id}/close`);
    return res.data.data;
  },

  /* ─── Results & re-attempts ─────────────────────────────────────── */

  getResults: async (id) => {
    const res = await api.get(`/assignments/${id}/results`);
    return res.data.data;
  },

  permitReAttempt: async (assignmentId, studentId) => {
    const res = await api.patch(
      `/assignments/${assignmentId}/students/${studentId}/permit-reattempt`,
      { studentId }
    );
    return res.data.data;
  },

  /* ─── Question Picker (v12 — fully rebuilt) ─────────────────────── */

  /**
   * Fetch questions for the assignment picker.
   *
   * Supports 3 modes (combinable):
   *   Mode A — Legacy single quiz:
   *     getPickerQuestions({ quizId: 'xxx', level: 1 })
   *
   *   Mode B — Multi-subject by slugs:
   *     getPickerQuestions({ subjectSlugs: 'psc-kerala,python' })
   *
   *   Mode C — Cross-subject search (ALL questions in DB):
   *     getPickerQuestions({ search: 'IT Act' })
   *
   *   Combined:
   *     getPickerQuestions({ subjectSlugs: 'psc-kerala', search: 'encryption', difficulty: 'medium' })
   *
   * @param {object} opts
   *   - quizId:       ObjectId string (legacy single quiz)
   *   - level:        number (optional level filter)
   *   - subjectSlugs: comma-separated slugs e.g. 'psc-kerala,python'
   *   - search:       string (cross-subject search, min 2 chars)
   *   - difficulty:   'all' | 'easy' | 'medium' | 'hard' (default 'all')
   *   - page:         number (default 1)
   *   - limit:        number (default 100)
   *
   * @returns {object}
   *   - questions[]:  flat list of all matching questions
   *   - grouped[]:    [{subjectName, subjectSlug, subjectCategory,
   *                     levels: [{level, questionCount, questions[]}],
   *                     totalQuestions, quizId, subjectId}]
   *   - total:        total count
   *
   * Each question includes:
   *   source ('admin'|'public'|'mine'), subjectName, subjectSlug,
   *   subjectCategory, quizId
   *   NOTE: correctAnswer is STRIPPED — teachers see options only
   */
  getPickerQuestions: async ({
    quizId,
    level,
    subjectSlugs,
    search,
    difficulty = 'all',
    page = 1,
    limit = 100,
  } = {}) => {
    const params = new URLSearchParams({ page, limit });
    if (quizId)                         params.append('quizId',       quizId);
    if (level)                          params.append('level',        level);
    if (subjectSlugs)                   params.append('subjectSlugs', subjectSlugs);
    if (search)                         params.append('search',       search);
    if (difficulty && difficulty !== 'all') params.append('difficulty', difficulty);
    const res = await api.get(`/assignments/picker?${params}`);
    return res.data.data;
  },

  /* ─── Share link ────────────────────────────────────────────────── */

  toggleShare: async (id) => {
    const res = await api.patch(`/assignments/${id}/share`);
    return res.data.data;
  },

  openShareLink: async (token) => {
    const res = await api.get(`/assignments/join/${token}`);
    return res.data.data;
  },

  requestCopy: async (token) => {
    const res = await api.post(`/assignments/join/${token}/request-copy`);
    return res.data.data;
  },

  resolveCopyRequest: async (assignmentId, requestId, action) => {
    const res = await api.post(
      `/assignments/${assignmentId}/copy-requests/resolve`,
      { requestId, action }
    );
    return res.data.data;
  },

  /* ─── Export ────────────────────────────────────────────────────── */

  /**
   * Open PDF export in new browser tab (browser handles download).
   * Uses api.js baseURL to support Dev Tunnels + LAN environments.
   */
  exportPdf: (id) => {
    const baseUrl = import.meta.env.VITE_API_URL;
    window.open(`${baseUrl}/assignments/${id}/export/pdf`, '_blank');
  },

  exportExcel: (id) => {
    const baseUrl = import.meta.env.VITE_API_URL;
    window.open(`${baseUrl}/assignments/${id}/export/excel`, '_blank');
  },

  /* ─── Student ───────────────────────────────────────────────────── */

  /**
   * Student: get their assigned assignments.
   * Response per assignment includes:
   *   studentStatus, canAttempt, isOpen, myAttempt,
   *   timeLeft, isMixed (v12)
   */
  getMine: async () => {
    const res = await api.get('/assignments/mine');
    return res.data.data;
  },
};