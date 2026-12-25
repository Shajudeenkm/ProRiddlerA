// ProtectedRoute.jsx — Guards routes by auth state and optional role check.
// Usage:
//   <Route element={<ProtectedRoute />}>           ← any logged-in user
//   <Route element={<ProtectedRoute roles={['admin']} />}>  ← admin only
//
// While session is restoring (loading=true) → show spinner, not redirect.
// If not authenticated → show AuthPromptModal + redirect to home.
// If wrong role → redirect to home with toast.

import { useEffect } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import toast from 'react-hot-toast';
import { useAuth }        from '@/store/AuthContext';
import { useAuthPrompt }  from '@/Components/AuthPromptModal/AuthPromptModal';
import PageLoader         from '@/Components/PageLoader/PageLoader';

const ROLE_LABELS = {
  admin:   'Admin',
  college: 'College',
  teacher: 'Teacher',
  student: 'Student',
};

function formatRoleList(roles) {
  const labels = roles.map((r) => ROLE_LABELS[r] || r);
  if (labels.length === 1) return labels[0];
  if (labels.length === 2) return `${labels[0]} or ${labels[1]}`;
  return `${labels.slice(0, -1).join(', ')} or ${labels[labels.length - 1]}`;
}

export default function ProtectedRoute({ roles }) {
  const { loading, isAuthenticated, hasRole } = useAuth();
  const { prompt }   = useAuthPrompt();
  const location     = useLocation();

  // Show auth prompt once when guest tries to access a protected route
  useEffect(() => {
    if (loading) return;
    if (!isAuthenticated) {
      prompt({
        feature: 'This page',
        title:   'Sign in to continue',
        message: 'You need a free account to access this page. It only takes a moment.',
      });
    }
  }, [loading, isAuthenticated, prompt, location.pathname]);

  // Still checking cookie — don't decide yet
  if (loading) {
    return <PageLoader fullscreen label="Checking session…" />;
  }

  // Not logged in → bounce to home (modal already shown via effect above)
  if (!isAuthenticated) {
    return <Navigate to="/" replace />;
  }

  // Logged in but wrong role → bounce to home with toast
  if (roles && !hasRole(roles)) {
    const required = formatRoleList(Array.isArray(roles) ? roles : [roles]);
    toast.error(`Access restricted — ${required} only`);
    return <Navigate to="/" replace />;
  }

  // All checks passed
  return <Outlet />;
}