// client/src/services/classGroupService.js

import api from './api';

export const classGroupService = {

  // ── Teacher: CRUD ───────────────────────────────────────────────

  // GET /classes?status=active&page=1&limit=20
  list: async ({ status = 'active', page = 1, limit = 20 } = {}) => {
    const res = await api.get('/classes', { params: { status, page, limit } });
    return res.data.data;
  },

  // GET /classes/:id
  get: async (id) => {
    const res = await api.get(`/classes/${id}`);
    return res.data.data;
  },

  // POST /classes
  create: async (data) => {
    const res = await api.post('/classes', data);
    return res.data.data;
  },

  // PATCH /classes/:id
  update: async (id, data) => {
    const res = await api.patch(`/classes/${id}`, data);
    return res.data.data;
  },

  // DELETE /classes/:id  (archive)
  archive: async (id) => {
    const res = await api.delete(`/classes/${id}`);
    return res.data;
  },

  // PATCH /classes/:id/restore
  restore: async (id) => {
    const res = await api.patch(`/classes/${id}/restore`);
    return res.data.data;
  },

  // ── Students ────────────────────────────────────────────────────

  // POST /classes/:id/students/bulk
  addStudents: async (id, studentIds) => {
    const res = await api.post(`/classes/${id}/students/bulk`, { studentIds });
    return res.data.data;
  },

  // DELETE /classes/:id/students/:userId
  removeStudent: async (id, userId) => {
    const res = await api.delete(`/classes/${id}/students/${userId}`);
    return res.data;
  },

  // ── Co-teachers ─────────────────────────────────────────────────

  // POST /classes/:id/co-teachers
  addCoTeacher: async (id, teacherId) => {
    const res = await api.post(`/classes/${id}/co-teachers`, { teacherId });
    return res.data.data;
  },

  // DELETE /classes/:id/co-teachers/:userId
  removeCoTeacher: async (id, userId) => {
    const res = await api.delete(`/classes/${id}/co-teachers/${userId}`);
    return res.data;
  },

  // ── Promote ─────────────────────────────────────────────────────

  // POST /classes/:id/promote
  promote: async (id, data) => {
    const res = await api.post(`/classes/${id}/promote`, data);
    return res.data.data;
  },

  // ── Analytics + Leaderboard ─────────────────────────────────────

  // GET /classes/:id/leaderboard
  getLeaderboard: async (id) => {
    const res = await api.get(`/classes/${id}/leaderboard`);
    return res.data.data;
  },

  // GET /classes/:id/analytics
  getAnalytics: async (id) => {
    const res = await api.get(`/classes/${id}/analytics`);
    return res.data.data;
  },

  // ── Reports (Milestone 2.5 — NEW) ───────────────────────────────

  // GET /classes/:id/reports
  // Returns: list of all assignments sent to this class with per-assignment stats
  // Plus class-wide summary (overall avg, pass rate, totals)
  getReports: async (id) => {
    const res = await api.get(`/classes/${id}/reports`);
    return res.data.data;
  },

  // GET /classes/:id/reports/:assignmentId
  // Returns: single assignment results filtered to ONLY this class's students
  getAssignmentReport: async (id, assignmentId) => {
    const res = await api.get(`/classes/${id}/reports/${assignmentId}`);
    return res.data.data;
  },

  // ── Public (no auth) ────────────────────────────────────────────

  // GET /classes/code/:code  (preview before join)
  previewByCode: async (code) => {
    const res = await api.get(`/classes/code/${code}`);
    return res.data.data;
  },

  // ── Student ─────────────────────────────────────────────────────

  // POST /classes/code/:code/join
  joinViaCode: async (code) => {
    const res = await api.post(`/classes/code/${code}/join`);
    return res.data.data;
  },

  // GET /classes/mine
  getMine: async () => {
    const res = await api.get('/classes/mine');
    return res.data.data;
  },
};