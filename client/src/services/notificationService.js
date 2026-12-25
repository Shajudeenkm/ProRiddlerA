// client/src/services/notificationService.js

import api from './api';

export const notificationService = {

  // ── Inbox (current user) ──────────────────────────
  list: async ({ page = 1, limit = 20, unread, type } = {}) => {
    const params = new URLSearchParams({ page, limit });
    if (unread !== undefined) params.append('unread', unread);
    if (type)                 params.append('type', type);
    const res = await api.get(`/notifications?${params}`);
    return res.data.data;
  },

  getUnreadCount: async () => {
    const res = await api.get('/notifications/unread-count');
    return res.data.data;
  },

  markRead: async (id) => {
    const res = await api.patch(`/notifications/${id}/read`);
    return res.data.data;
  },

  markAllRead: async () => {
    const res = await api.patch('/notifications/read-all');
    return res.data.data;
  },

  clearRead: async () => {
    const res = await api.delete('/notifications/clear-read');
    return res.data.data;
  },

  // ── Admin: Broadcasts (Milestone 2.6) ─────────────
  //
  // payload shape:
  //   {
  //     title, message, link?,
  //     audience: 'all' | 'students' | 'teachers' | 'colleges' |
  //               'admins' | 'role' | 'college_members' |
  //               'class_members' | 'specific',
  //     role?, collegeId?, classGroupId?, userIds?,
  //     priority: 'normal' | 'important' | 'urgent',
  //     type?, sendEmail?: boolean
  //   }
  broadcast: async (payload) => {
    const res = await api.post('/notifications/broadcast', payload);
    return res.data.data;
  },

  // Returns { count, audience } — used by composer to show
  // "Will reach X users" before sending
  previewAudience: async (payload) => {
    const res = await api.post('/notifications/preview-audience', payload);
    return res.data.data;
  },

  // Admin: list of past broadcasts with delivery + read stats
  getBroadcastHistory: async ({ limit = 30 } = {}) => {
    const res = await api.get(`/notifications/broadcast-history?limit=${limit}`);
    return res.data.data;
  },

  // Admin: send monthly top-3 leaderboard to all users
  sendMonthlyLeaderboard: async () => {
    const res = await api.post('/notifications/monthly-leaderboard');
    return res.data.data;
  },
};