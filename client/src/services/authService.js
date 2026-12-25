// authService.js — Auth API calls. All responses unwrap data.data for convenience.

import api from './api';

export const authService = {
  signup: async (name, email, password, role = 'student') => {
    const res = await api.post('/auth/signup', { name, email, password, role });
    return res.data.data;
  },

  login: async (email, password) => {
    const res = await api.post('/auth/login', { email, password });
    return res.data.data;
  },

  collegeLogin: async (email, password, collegeCode) => {
    const res = await api.post('/auth/college-login', { email, password, collegeCode });
    return res.data.data;
  },

  logout: async () => {
    const res = await api.post('/auth/logout');
    return res.data;
  },

  getMe: async () => {
    const res = await api.get('/auth/me');
    return res.data.data;
  },

  refresh: async () => {
    const res = await api.post('/auth/refresh');
    return res.data.data;
  },

  forgotPassword: async (email) => {
    const res = await api.post('/auth/forgot-password', { email });
    return res.data;
  },

  resetPassword: async (token, password) => {
    const res = await api.post(`/auth/reset-password/${token}`, { password });
    return res.data;
  },

  sendVerification: async () => {
    const res = await api.post('/auth/send-verification');
    return res.data;
  },

  verifyEmail: async (token) => {
    const res = await api.post(`/auth/verify-email/${token}`);
    return res.data;
  },
};