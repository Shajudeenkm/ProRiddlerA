// AuthContext.jsx — Global auth state.
// On app load: calls GET /api/v1/auth/me to restore session from httpOnly cookie.
// All auth actions (login/signup/logout) update state here.
// Axios interceptor in api.js handles 401 → refresh → retry automatically.

import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { authService } from '@/services/authService';

const AuthContext = createContext(null);

// Set to true to see auth diagnostics in browser console
const DEBUG_AUTH = import.meta.env.DEV;

export function AuthProvider({ children }) {
  const [user, setUser]       = useState(null);
  const [loading, setLoading] = useState(true);

  // Restore session on mount — cookie is sent automatically (withCredentials: true)
  const restoreSession = useCallback(async () => {
    if (DEBUG_AUTH) console.log('[Auth] Restoring session…');
    try {
      const data = await authService.getMe();
      if (DEBUG_AUTH) console.log('[Auth] ✓ Session restored:', data.user?.email);
      setUser(data.user);
    } catch (err) {
      // 401 = not logged in = normal state
      // 429 = rate limited = ignore during restore to avoid flooding
      if (DEBUG_AUTH) {
        const status = err?.response?.status;
        const msg    = err?.response?.data?.message || err.message;
        if (status === 401 || status === 429) {
          console.log(`[Auth] No active session (${status})`);
        } else {
          console.warn(`[Auth] ✗ Session restore failed [${status}]:`, msg);
        }
      }
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    restoreSession();
  }, [restoreSession]);

  const login = useCallback(async (email, password) => {
    const data = await authService.login(email, password);
    if (DEBUG_AUTH) console.log('[Auth] ✓ Logged in:', data.user?.email);
    setUser(data.user);
    return data;
  }, []);

  const collegeLogin = useCallback(async (email, password, collegeCode) => {
    const data = await authService.collegeLogin(email, password, collegeCode);
    if (DEBUG_AUTH) console.log('[Auth] ✓ College logged in:', data.user?.email);
    setUser(data.user);
    return data;
  }, []);

  const signup = useCallback(async (name, email, password, role) => {
    const data = await authService.signup(name, email, password, role);
    if (DEBUG_AUTH) console.log('[Auth] ✓ Signed up:', data.user?.email);
    setUser(data.user);
    return data;
  }, []);

  const logout = useCallback(async () => {
    try {
      await authService.logout();
      if (DEBUG_AUTH) console.log('[Auth] ✓ Logged out');
    } finally {
      setUser(null);
    }
  }, []);

  const refreshUser = useCallback(async () => {
    try {
      const data = await authService.getMe();
      setUser(data.user);
    } catch {
      setUser(null);
    }
  }, []);

  const isAuthenticated = Boolean(user);

  const hasRole = useCallback((roles) => {
    if (!user) return false;
    const allowed = Array.isArray(roles) ? roles : [roles];
    return allowed.includes(user.role);
  }, [user]);

  return (
    <AuthContext.Provider value={{
      user,
      loading,
      isAuthenticated,
      login,
      collegeLogin,
      signup,
      logout,
      refreshUser,
      hasRole,
    }}>
      {children}
    </AuthContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}