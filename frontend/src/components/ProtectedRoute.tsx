import type { ReactNode } from 'react';
import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { LoadingSpinner } from './ui/LoadingSpinner';

interface ProtectedRouteProps {
  requireAdmin?: boolean;
  children?: ReactNode;
}

/**
 * Route guard protecting authenticated pages and optional admin-only routes.
 * Waits for initial `/auth/me` hydration before redirecting unauthenticated
 * visitors to `/login` or non-admin users to `/`.
 */
export function ProtectedRoute({
  requireAdmin = false,
  children,
}: ProtectedRouteProps) {
  const { isAuthenticated, isAdmin, isLoading } = useAuth();

  if (isLoading) {
    return <LoadingSpinner fullScreen message="Verifying session..." />;
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  if (requireAdmin && !isAdmin) {
    return <Navigate to="/" replace />;
  }

  return <>{children ?? <Outlet />}</>;
}
