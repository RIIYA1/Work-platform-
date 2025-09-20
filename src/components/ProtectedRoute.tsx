import React from 'react';
import { Navigate } from 'react-router-dom';
import { authService } from '../lib/auth';

interface ProtectedRouteProps {
  children: React.ReactNode;
  userType?: 'user' | 'worker';
}

const ProtectedRoute: React.FC<ProtectedRouteProps> = ({ children, userType }) => {
  const currentUser = authService.getCurrentUser();

  if (!currentUser) {
    return <Navigate to="/login" replace />;
  }

  if (userType && currentUser.type !== userType) {
    // Redirect to appropriate dashboard based on user type
    const redirectPath = currentUser.type === 'user' ? '/user-dashboard' : '/worker-dashboard';
    return <Navigate to={redirectPath} replace />;
  }

  return <>{children}</>;
};

export default ProtectedRoute;