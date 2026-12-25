// client/src/services/collegeService.js

import api from './api';

export const collegeService = {

  // ─── List / search ─────────────────────────────────

  list: async ({ search = '', page = 1, limit = 20 } = {}) => {
    const params = new URLSearchParams({ search, page, limit });
    const res = await api.get(`/colleges?${params}`);
    return res.data.data;
  },

  // FIX (Bug 32): search now accepts a STRING (quick text search)
  //   OR an object with structured filters. ClassCreate picker calls
  //   it with a string — previously broke silently.
  search: async (queryOrOpts = '') => {
    let params;
    if (typeof queryOrOpts === 'string') {
      // Quick text search (used by ClassCreate college picker, etc.)
      params = new URLSearchParams({ name: queryOrOpts });
    } else {
      const {
        name = '', code = '', stateCode = '', districtCode = '',
      } = queryOrOpts || {};
      params = new URLSearchParams({ name, code, stateCode, districtCode });
    }
    const res = await api.get(`/colleges/search?${params}`);
    return res.data.data;
  },

  get: async (id) => {
    const res = await api.get(`/colleges/${id}`);
    return res.data.data;
  },

  create: async (data) => {
    const res = await api.post('/colleges', data);
    return res.data.data;
  },

  update: async (id, data) => {
    const res = await api.patch(`/colleges/${id}`, data);
    return res.data.data;
  },

  verify: async (id) => {
    const res = await api.patch(`/colleges/${id}/verify`);
    return res.data.data;
  },

  delete: async (id) => {
    const res = await api.delete(`/colleges/${id}`);
    return res.data.data;
  },

  getLeaderboard: async (id, { limit = 50 } = {}) => {
    const res = await api.get(`/colleges/${id}/leaderboard?limit=${limit}`);
    return res.data.data;
  },

  getVsLeaderboard: async ({ limit = 20 } = {}) => {
    const res = await api.get(`/colleges/vs-leaderboard?limit=${limit}`);
    return res.data.data;
  },

  uploadLogo: async (id, file) => {
    const form = new FormData();
    form.append('logo', file);
    const res = await api.post(`/colleges/${id}/logo`, form, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return res.data.data;
  },

  // ─── College Connection ────────────────────────────

  joinRequest: async (id, { message = '' } = {}) => {
    const res = await api.post(`/colleges/${id}/join-request`, { message });
    return res.data.data;
  },

  getMyRequest: async () => {
    const res = await api.get('/colleges/my-request');
    return res.data.data;
  },

  cancelRequest: async () => {
    const res = await api.delete('/colleges/my-request');
    return res.data.data;
  },

  getRequests: async (id, { status = '', page = 1, limit = 20 } = {}) => {
    const params = new URLSearchParams({ page, limit });
    if (status) params.append('status', status);
    const res = await api.get(`/colleges/${id}/requests?${params}`);
    return res.data.data;
  },

  approveRequest: async (id, reqId) => {
    const res = await api.patch(`/colleges/${id}/requests/${reqId}/approve`);
    return res.data.data;
  },

  rejectRequest: async (id, reqId) => {
    const res = await api.patch(`/colleges/${id}/requests/${reqId}/reject`);
    return res.data.data;
  },

  getStudents: async (id, { search = '', teacherId = '', page = 1, limit = 20 } = {}) => {
    const params = new URLSearchParams({ page, limit });
    if (search)    params.append('search', search);
    if (teacherId) params.append('teacherId', teacherId);
    const res = await api.get(`/colleges/${id}/students?${params}`);
    return res.data.data;
  },

  getTeachers: async (id) => {
    const res = await api.get(`/colleges/${id}/teachers`);
    return res.data.data;
  },

  inviteTeacher: async (id, { email, name = '' }) => {
    const res = await api.post(`/colleges/${id}/invite-teacher`, { email, name });
    return res.data.data;
  },
};