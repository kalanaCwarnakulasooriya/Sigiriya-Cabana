import type { ReactNode } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { useAdminAuth } from '@/context/AdminAuthContext';
import { getDefaultAdminRoute, hasRoleAccess } from '@/utils/rbac';
import type { AdminRole } from '@/types';

export function ProtectedAdminRoute() {
  const { isAuthenticated, isLoading } = useAdminAuth();
  const location = useLocation();

  if (isLoading) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-cream text-forest">
        <Loader2 className="h-8 w-8 animate-spin text-terracotta" />
        <p className="mt-3 text-sm font-medium text-charcoal-muted">
          Verifying admin session...
        </p>
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <Navigate
        to="/admin/login"
        replace
        state={{ from: location.pathname }}
      />
    );
  }

  return <Outlet />;
}

interface RoleProtectedRouteProps {
  allowedRoles: readonly AdminRole[];
  children: ReactNode;
}

export function RoleProtectedRoute({
  allowedRoles,
  children,
}: RoleProtectedRouteProps) {
  const { admin } = useAdminAuth();

  if (!admin) {
    return <Navigate to="/admin/login" replace />;
  }

  if (!hasRoleAccess(admin.role, allowedRoles)) {
    return <Navigate to={getDefaultAdminRoute(admin.role)} replace />;
  }

  return <>{children}</>;
}
