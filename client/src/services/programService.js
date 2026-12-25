// client/src/services/programService.js

import api from './api';

export const programService = {

  // ── List programs ───────────────────────────────────────────────
  // department or college filter required for non-admin
  list: async ({ department, college, isActive, page = 1, limit = 20 } = {}) => {
    const params = new URLSearchParams({ page, limit });
    if (department)         params.append('department', department);
    if (college)            params.append('college',    college);
    if (isActive !== undefined) params.append('isActive', isActive);
    const res = await api.get(`/programs?${params}`);
    return res.data.data;
  },

  // ── Get single program ──────────────────────────────────────────
  get: async (id) => {
    const res = await api.get(`/programs/${id}`);
    return res.data.data;
  },

  // ── Create program ──────────────────────────────────────────────
  create: async (data) => {
    const res = await api.post('/programs', data);
    return res.data.data;
  },

  // ── Update program ──────────────────────────────────────────────
  update: async (id, data) => {
    const res = await api.patch(`/programs/${id}`, data);
    return res.data.data;
  },

  // ── Delete program (admin only — soft) ──────────────────────────
  delete: async (id) => {
    const res = await api.delete(`/programs/${id}`);
    return res.data.data;
  },

  // ── Get batches under a program ─────────────────────────────────
  getBatches: async (id) => {
    const res = await api.get(`/programs/${id}/batches`);
    return res.data.data;
  },
};