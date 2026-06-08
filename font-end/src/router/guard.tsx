import { Navigate, useLocation } from 'react-router-dom';
import { useAuthStore } from '../store/authStore';
import { staticRoutes } from './auto-import';
import { filterRoutesByRole } from './utils';

interface ProtectedRouteProps {
  children: React.ReactNode;
}

export function ProtectedRoute({ children }: ProtectedRouteProps) {
  const token = useAuthStore((s) => s.token);
  const user = useAuthStore((s) => s.user);
  const location = useLocation();

  if (!token) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  const currentPath = location.pathname;
  const currentRoute = staticRoutes.find((r) => r.path === currentPath);

  if (currentRoute && currentRoute.meta.roles && user?.role) {
    const allowed = filterRoutesByRole([currentRoute], user.role);
    if (allowed.length === 0) {
      return <Navigate to="/403" replace />;
    }
  }

  return <>{children}</>;
}
