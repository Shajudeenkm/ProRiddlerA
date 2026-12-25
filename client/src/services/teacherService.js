// \client\src\services\teacherService.js

import api from './api';

export const teacherService = {

  // ─── Invite ───────────────────────────────────────
  getInvite: async () => {
    const res = await api.get('/teacher/invite');
    return res.data.data;
  },

  regenerateInvite: async () => {
    const res = await api.post('/teacher/invite/regenerate');
    return res.data.data;
  },

  // ─── Preview (public — via code) ──────────────────
  getTeacherPreview: async (code) => {
    const res = await api.get(`/teachers/${code}/preview`);
    return res.data.data;
  },

  // ─── Join (student) ───────────────────────────────
  joinViaCode: async (code) => {
    const res = await api.post('/teachers/join', { code });
    return res.data.data;
  },

  // ─── Students ─────────────────────────────────────
  getStudents: async ({ status = 'active', page = 1, limit = 20 } = {}) => {
    const res = await api.get(`/teacher/students?status=${status}&page=${page}&limit=${limit}`);
    return res.data.data;
  },

  approveStudent: async (relationshipId) => {
    const res = await api.patch(`/teacher/students/${relationshipId}/approve`);
    return res.data.data;
  },

  rejectStudent: async (relationshipId, reason = '') => {
    const res = await api.patch(`/teacher/students/${relationshipId}/reject`, { reason });
    return res.data.data;
  },

  removeStudent: async (relationshipId) => {
    const res = await api.delete(`/teacher/students/${relationshipId}`);
    return res.data.data;
  },

  // ─── Dashboard ────────────────────────────────────
  getDashboard: async () => {
    const res = await api.get('/teacher/dashboard');
    return res.data.data;
  },

  // ─── My teachers (student) ────────────────────────
  getMyTeachers: async () => {
    const res = await api.get('/teachers/my-teachers');
    return res.data.data;
  },
};