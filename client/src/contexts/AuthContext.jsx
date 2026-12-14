import { createContext, useContext, useState, useEffect } from 'react';
import api from '../utils/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    checkAuth();
  }, []);

  const checkAuth = async () => {
    const token = localStorage.getItem('token');
    if (!token) {
      setLoading(false);
      return;
    }

    try {
      const response = await api.get('/auth/me');
      setUser(response.data.user);
    } catch (error) {
      localStorage.removeItem('token');
    } finally {
      setLoading(false);
    }
  };

  const login = async (email, password) => {
    const response = await api.post('/auth/login', { email, password });
    localStorage.setItem('token', response.data.token);
    setUser(response.data.user);
    return response.data;
  };

  const register = async (email, password, acceptTerms) => {
    const response = await api.post('/auth/register', { email, password, acceptTerms });
    localStorage.setItem('token', response.data.token);
    setUser(response.data.user);
    return response.data;
  };

  const giveRecordingConsent = async () => {
    const response = await api.post('/me/consent/recording');
    setUser(prev => ({
      ...prev,
      recordingConsentAt: response.data.recordingConsentAt
    }));
    return response.data;
  };

  const requestValidatorAccess = async () => {
    const response = await api.post('/me/validator-request');
    setUser(prev => ({
      ...prev,
      isValidator: response.data.isValidator ?? prev?.isValidator,
      validatorRequestedAt: response.data.validatorRequestedAt
    }));
    return response.data;
  };

  const cancelValidatorRequest = async () => {
    const response = await api.delete('/me/validator-request');
    setUser(prev => ({
      ...prev,
      validatorRequestedAt: null
    }));
    return response.data;
  };

  const logout = async () => {
    try {
      await api.post('/auth/logout');
    } catch (error) {
      // Ignore errors during logout
    }
    localStorage.removeItem('token');
    setUser(null);
  };

  const value = {
    user,
    loading,
    login,
    register,
    logout,
    giveRecordingConsent,
    requestValidatorAccess,
    cancelValidatorRequest,
    isAuthenticated: !!user,
    isAdmin: user?.role === 'admin',
    isValidator: user?.role === 'admin' || !!user?.isValidator,
    hasValidatorRequest: !!user?.validatorRequestedAt,
    hasRecordingConsent: !!user?.recordingConsentAt
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
