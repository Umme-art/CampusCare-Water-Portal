import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { LoadingSpinner } from './LoadingSpinner';

export default function ProtectedRoute({ children, roles }) {
  const { studentUser, adminUser, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <LoadingSpinner label="Verifying session..." />
      </div>
    );
  }

  const isAdminRoute = roles && roles.length === 1 && roles[0] === 'admin';

  if (isAdminRoute) {
    if (!adminUser || adminUser.role !== 'admin') {
      return <Navigate to="/admin/login" state={{ from: location }} replace />;
    }
    return children;
  }

  if (!studentUser) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (roles && !roles.includes(studentUser.role)) {
    const homeByRole = {
      student: '/student/dashboard',
      staff: '/staff/dashboard',
    };
    return <Navigate to={homeByRole[studentUser.role] || '/login'} replace />;
  }

  return children;
}
