// PublicOnlyRoute.jsx — Inverse of ProtectedRoute.
// Used on /login and /signup — authenticated users get redirected to home.
// Prevents the awkward case of a logged-in user seeing the login form.

import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '@/store/AuthContext';

export default function PublicOnlyRoute() {
  const { isAuthenticated, loading } = useAuth();

  if (loading) {
    return (
      <div style={{
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        fontFamily: 'Poppins, sans-serif',
        color: '#73879c',
      }}>
        Loading...
      </div>
    );
  }

  // Already logged in — bounce to home
  if (isAuthenticated) {
    return <Navigate to="/" replace />;
  }

  return <Outlet />;
}