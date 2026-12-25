// client/src/services/batchService.js

import api from './api';

export const batchService = {

  // ── List batches ────────────────────────────────────────────────
  list: async ({ program, department, college, status, page = 1, limit = 20 } = {}) => {
    const params = new URLSearchParams({ page, limit });
    if (program)    params.append('program',    program);
    if (department) params.append('department', department);
    if (college)    params.append('college',    college);
    if (status)     params.append('status',     status);
    const res = await api.get(`/batches?${params}`);
    return res.data.data;
  },

  // ── Get single batch (full detail) ─────────────────────────────
  get: async (id) => {
    const res = await api.get(`/batches/${id}`);
    return res.data.data;
  },

  // ── Create batch ────────────────────────────────────────────────
  // createFirstClass: true (default) → also creates S1 ClassGroup
  create: async (data) => {
    const res = await api.post('/batches', data);
    return res.data.data;
  },

  // ── Update batch (strength, status) ────────────────────────────
  update: async (id, data) => {
    const res = await api.patch(`/batches/${id}`, data);
    return res.data.data;
  },

  // ── Students ────────────────────────────────────────────────────

  // Add students in bulk
  addStudents: async (id, { studentIds, joinedAtSemester = 1 } = {}) => {
    const res = await api.post(`/batches/${id}/students/bulk`, {
      studentIds,
      joinedAtSemester,
    });
    return res.data.data;
  },

  // Edit roll number / register number for one student
  updateStudent: async (id, userId, data) => {
    const res = await api.patch(`/batches/${id}/students/${userId}`, data);
    return res.data.data;
  },

  // Remove student from batch (soft)
  removeStudent: async (id, userId) => {
    const res = await api.delete(`/batches/${id}/students/${userId}`);
    return res.data.data;
  },

  // ── Promote ─────────────────────────────────────────────────────
  // Advances batch by 1 semester, creates new ClassGroup
  promote: async (id, { newClassName, copyStudents = true, archiveOld = true } = {}) => {
    const res = await api.post(`/batches/${id}/promote`, {
      newClassName,
      copyStudents,
      archiveOld,
    });
    return res.data.data;
  },

  // ── Demote requests ─────────────────────────────────────────────

  // Teacher submits de-promote request (cannot de-promote directly)
  createDemoteRequest: async (id, { classGroupId, reason, targetSemester }) => {
    const res = await api.post(`/batches/${id}/demote-requests`, {
      classGroupId,
      reason,
      targetSemester,
    });
    return res.data.data;
  },

  // College admin lists all demote requests for a batch
  listDemoteRequests: async (id) => {
    const res = await api.get(`/batches/${id}/demote-requests`);
    return res.data.data;
  },

  // College admin approves or rejects a demote request
  resolveDemoteRequest: async (id, reqId, { action, reason }) => {
    const res = await api.patch(`/batches/${id}/demote-requests/${reqId}`, {
      action,
      reason,
    });
    return res.data.data;
  },
};