import { Navigate, Outlet, useLocation } from 'react-router-dom';
import type { UserRole } from '../api/types';
import { useAuth } from './authContextStore';
import { isTokenExpired } from './jwt';

interface ProtectedRouteProps {
  allowedRoles?: UserRole[];
}

export function ProtectedRoute({ allowedRoles }: ProtectedRouteProps) {
  const { user, isAuthenticated, hasRole } = useAuth();
  const location = useLocation();

  if (!isAuthenticated || !user || isTokenExpired(user)) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (allowedRoles && allowedRoles.length > 0 && !hasRole(...allowedRoles)) {
    return (
      <div className="rounded-lg border border-rose-200 bg-rose-50 p-6 text-sm text-rose-800">
        <h2 className="font-semibold text-rose-900">Access restricted</h2>
        <p className="mt-1">
          Your role ({user.role}) does not have permission to view this section.
        </p>
      </div>
    );
  }

  return <Outlet />;
}
