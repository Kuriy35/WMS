import React, { useEffect, useState } from 'react';
import { Navigate } from 'react-router-dom';
import { useAuthStore } from '../../stores/authStore';
import api from '../../api/client';

export default function RequireAuth({ children }: { children: React.ReactNode }) {
  const isAuthenticated = useAuthStore(s => s.isAuthenticated);
  const clearUser = useAuthStore(s => s.clearUser);
  const [isValidating, setIsValidating] = useState(true);

  useEffect(() => {
    if (!isAuthenticated) {
      setIsValidating(false);
      return;
    }

    // Ping /auth/me to verify the cookie is still valid
    api.get('/auth/me')
      .then(() => setIsValidating(false))
      .catch(() => {
        clearUser();
        setIsValidating(false);
      });
  }, [isAuthenticated, clearUser]);

  if (isValidating) return <div style={{ padding: '2rem' }}>Validating session...</div>;

  return isAuthenticated ? <>{children}</> : <Navigate to="/login" replace />;
}
