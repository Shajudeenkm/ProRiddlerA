// client/src/services/api.js

// Axios instance with auto-refresh interceptor.
// Pillar #4: 401 on protected endpoints → POST /auth/refresh → retry original.
// CRITICAL: Auth endpoints (login/signup/refresh/logout) are SKIPPED
//           — a 401 on /auth/login means "wrong credentials", not "expired token".
//           Trying to refresh would loop and cause hangs.
//
// Runtime API URL detection:
//   localhost       → VITE_API_URL from .env
//   devtunnels.ms   → auto-replace -5173. with -5000. in origin
//   LAN IP          → same host, port 5000

import axios from 'axios';

// ─── Runtime API URL detection ───────────────────────────────
const getApiUrl = () => {
  const hostname = window.location.hostname;
  const origin   = window.location.origin;

  // LAN access (e.g., 192.168.x.x:5175)
  if (/^\d+\.\d+\.\d+\.\d+$/.test(hostname)) {
    return `http://${hostname}:5000/api/v1`;
  }

  // VS Code Dev Tunnels (e.g. abc123-5173.inc1.devtunnels.ms)
  if (hostname.includes('devtunnels.ms')) {
    return `${origin.replace('-5175.', '-5000.')}/api/v1`;
  }

  // Local development fallback
  return import.meta.env.VITE_API_URL || 'http://localhost:5000/api/v1';
};

const api = axios.create({
  baseURL:         getApiUrl(),
  withCredentials: true,
  headers:         { 'Content-Type': 'application/json' },
  timeout:         15000,
});

// ─── Endpoints that should NEVER trigger token refresh ───────
// A 401 on these means the request itself failed (bad creds, etc.)
// Not "your access token expired"
const AUTH_PATHS = [
  '/auth/login',
  '/auth/college-login', // NEW
  '/auth/signup',
  '/auth/refresh',
  '/auth/logout',
  '/auth/forgot-password',
  '/auth/reset-password',
  '/auth/verify-email',
];

function isAuthEndpoint(url = '') {
  return AUTH_PATHS.some((path) => url.includes(path));
}

// ─── Refresh queue (prevents parallel refresh storms) ────────
let isRefreshing = false;
let refreshQueue = [];

function processQueue(error) {
  refreshQueue.forEach((cb) => (error ? cb.reject(error) : cb.resolve()));
  refreshQueue = [];
}

// ─── Response interceptor ────────────────────────────────────
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const original = error.config;
    const url      = original?.url || '';

    // ─── Pass-through cases (no refresh attempt) ────────
    // 1. Not a 401
    // 2. Already retried once
    // 3. Original request is an auth endpoint
    if (
      error.response?.status !== 401 ||
      original?._retry ||
      isAuthEndpoint(url)
    ) {
      return Promise.reject(error);
    }

    // ─── Refresh path ───────────────────────────────────
    if (isRefreshing) {
      // Another refresh in flight — queue this request
      return new Promise((resolve, reject) => {
        refreshQueue.push({ resolve, reject });
      })
        .then(() => api(original))
        .catch((e) => Promise.reject(e));
    }

    original._retry = true;
    isRefreshing    = true;

    try {
      await api.post('/auth/refresh');
      processQueue(null);
      return api(original); // retry original
    } catch (refreshError) {
      processQueue(refreshError);
      return Promise.reject(refreshError);
    } finally {
      isRefreshing = false;
    }
  }
);

export default api;