import { Navigate, useLocation } from 'react-router-dom';
import type { ReactNode } from 'react';
import { useAuth } from '../contexts/AuthContext';
import type { UserRole } from '../types/database';

interface ProtectedRouteProps {
  /** Allowed Indonesian roles. Omit to allow any logged-in user. */
  allowedRoles?: UserRole[];
  /** When true, also grants access to any logged-in user who owns a store. */
  allowStoreOwner?: boolean;
  children: ReactNode;
}

export function ProtectedRoute({
  allowedRoles,
  allowStoreOwner = false,
  children,
}: ProtectedRouteProps) {
  const { user, role, hasStore, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F8FAF8]">
        <div className="flex flex-col items-center gap-3">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-slate-200 border-t-green-700" />
          <p className="text-sm text-slate-600">Memeriksa sesi akun...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    const returnTo = `${location.pathname}${location.search}`;
    return <Navigate to={`/login?returnTo=${encodeURIComponent(returnTo)}`} replace />;
  }

  const effectiveRole: UserRole = role ?? 'pembeli';

  if (allowStoreOwner && hasStore) {
    return <>{children}</>;
  }

  if (allowedRoles && !allowedRoles.includes(effectiveRole)) {
    // Redirect cleanly without an intimidating blocking banner
    const fallback = effectiveRole === 'admin' ? '/admin' : '/';
    return <Navigate to={fallback} replace />;
  }

  return <>{children}</>;
}
