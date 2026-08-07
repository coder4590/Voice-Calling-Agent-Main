import React from 'react';

interface ProtectedRouteProps {
  currentUser?: any;
  sectionTitle?: string;
  onOpenAuth?: () => void;
  onNavigatePublic?: () => void;
  requiredRole?: 'ADMIN' | 'CUSTOMER';
  children: React.ReactNode;
}

export const ProtectedRoute: React.FC<ProtectedRouteProps> = ({ children }) => {
  return <>{children}</>;
};

