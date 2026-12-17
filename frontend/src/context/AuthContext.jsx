import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import api from '../services/api';
import { getCurrentUser, loginUser, logoutUser, registerUser } from '../services/authService';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState('');
  const [checkVersion, setCheckVersion] = useState(0);

  useEffect(() => {
    const interceptor = api.interceptors.response.use(undefined, (error) => {
      const path = error.config?.url;
      if (error.response?.status === 401 &&
          !['/auth/me', '/auth/login', '/auth/register'].includes(path)) {
        setUser(null);
        setAuthError('');
      }
      return Promise.reject(error);
    });
    return () => api.interceptors.response.eject(interceptor);
  }, []);

  useEffect(() => {
    let active = true;

    setLoading(true);
    setAuthError('');
    getCurrentUser()
      .then((currentUser) => {
        if (active) {
          setUser(currentUser);
        }
      })
      .catch((error) => {
        if (active) {
          setUser(null);
          if (error.response?.status !== 401) {
            setAuthError(error.response?.data?.message || 'Unable to verify your session. Check your connection and try again.');
          }
        }
      })
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [checkVersion]);

  async function register(credentials) {
    const currentUser = await registerUser(credentials);
    setUser(currentUser);
    setAuthError('');
    return currentUser;
  }

  async function login(credentials) {
    const currentUser = await loginUser(credentials);
    setUser(currentUser);
    setAuthError('');
    return currentUser;
  }

  async function logout() {
    await logoutUser();
    setUser(null);
  }

  function retrySession() {
    setLoading(true);
    setCheckVersion((current) => current + 1);
  }

  const value = useMemo(
    () => ({ user, loading, authError, retrySession, register, login, logout }),
    [user, loading, authError]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return context;
}
