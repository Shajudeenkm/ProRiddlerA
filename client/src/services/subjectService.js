// client/src/services/subjectService.js

import api from './api';

// ════════════════════════════════════════════════════
//  SUBJECT SERVICE
//  Talks to GET/POST/PATCH/DELETE /api/v1/subjects
//
//  Used by:
//    CategoryGrid   → listSubjects() (public, no auth)
//    AdminSubjects  → all methods
//    QuizList       → getSubject() to show language picker
// ════════════════════════════════════════════════════

/**
 * List all approved + active subjects (public)
 * Optionally filter by category, targetRole, search
 */
const listSubjects = async ({
  category,
  isActive,
  isApproved,
  targetRole,
  search,
  page  = 1,
  limit = 50,
} = {}) => {
  const params = new URLSearchParams();
  if (category)              params.set('category',   category);
  if (isActive   !== undefined) params.set('isActive',   isActive);
  if (isApproved !== undefined) params.set('isApproved', isApproved);
  if (targetRole)            params.set('targetRole', targetRole);
  if (search)                params.set('search',     search);
  params.set('page',  page);
  params.set('limit', limit);

  const { data } = await api.get(`/subjects?${params.toString()}`);
  return data.data; // { subjects, pagination }
};

/**
 * Get single subject by ID
 */
const getSubject = async (id) => {
  const { data } = await api.get(`/subjects/${id}`);
  return data.data; // { subject }
};

/**
 * Create subject — admin only
 */
const createSubject = async (payload) => {
  const { data } = await api.post('/subjects', payload);
  return data.data; // { subject }
};

/**
 * Teacher requests a new subject — pending admin approval
 */
const requestSubject = async (payload) => {
  const { data } = await api.post('/subjects/request', payload);
  return data.data; // { subject }
};

/**
 * Update subject — admin only
 */
const updateSubject = async (id, payload) => {
  const { data } = await api.patch(`/subjects/${id}`, payload);
  return data.data; // { subject }
};

/**
 * Approve or reject a subject — admin only
 * @param {string} id
 * @param {boolean} isApproved
 */
const approveSubject = async (id, isApproved) => {
  const { data } = await api.patch(`/subjects/${id}/approve`, { isApproved });
  return data.data; // { subject }
};

/**
 * Soft delete (deactivate) subject — admin only
 */
const deleteSubject = async (id) => {
  const { data } = await api.delete(`/subjects/${id}`);
  return data.data;
};

export const subjectService = {
  listSubjects,
  getSubject,
  createSubject,
  requestSubject,
  updateSubject,
  approveSubject,
  deleteSubject,
};