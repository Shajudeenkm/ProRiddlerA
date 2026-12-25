// client/src/services/departmentService.js

import api from './api';

export const departmentService = {

  // ── List departments ────────────────────────────────────────────
  // college filter required for non-admin users
  list: async ({ college, type, isActive, page = 1, limit = 20 } = {}) => {
    const params = new URLSearchParams({ page, limit });
    if (college)            params.append('college',  college);
    if (type)               params.append('type',     type);
    if (isActive !== undefined) params.append('isActive', isActive);
    const res = await api.get(`/departments?${params}`);
    return res.data.data;
  },

  // ── Get single department ───────────────────────────────────────
  get: async (id) => {
    const res = await api.get(`/departments/${id}`);
    return res.data.data;
  },

  // ── Create department ───────────────────────────────────────────
  create: async (data) => {
    const res = await api.post('/departments', data);
    return res.data.data;
  },

  // ── Update department ───────────────────────────────────────────
  update: async (id, data) => {
    const res = await api.patch(`/departments/${id}`, data);
    return res.data.data;
  },

  // ── Delete department (admin only — soft) ───────────────────────
  delete: async (id) => {
    const res = await api.delete(`/departments/${id}`);
    return res.data.data;
  },

  // ── Get programs under a department ────────────────────────────
  getPrograms: async (id) => {
    const res = await api.get(`/departments/${id}/programs`);
    return res.data.data;
  },
};