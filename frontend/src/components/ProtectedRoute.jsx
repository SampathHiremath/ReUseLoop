import { Navigate, useLocation } from 'react-router-dom';
import { RefreshCw } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function ProtectedRoute({ children, allowedRoles }) {
  const { user, loading, isAuthenticated } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <div className="flex items-center gap-2.5 text-sm font-medium text-[#5B6B63]">
          <RefreshCw className="h-4 w-4 animate-spin text-[#2E7D5B]" />
          Loading your account...
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (allowedRoles && !allowedRoles.includes(user.role) && !user.is_staff) {
    return (
      <div className="mx-auto max-w-xl px-6 py-20 text-center">
        <h1 className="text-2xl font-bold text-[#12372A]">Access Restricted</h1>
        <p className="mt-2 text-sm text-[#5B6B63]">
          Your account role does not have permission to view this page.
        </p>
      </div>
    );
  }

  return children;
}
