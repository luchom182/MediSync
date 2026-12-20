import React, { createContext, useContext, useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { api } from '../services/api';
import { useToast } from './ToastContext';
import { clearClientUsageCache } from '../components/StorageUsageCard';

const AuthContext = createContext();

const RETRY_DELAYS_MS = [2000, 4000, 8000, 12000];

const waitWithSignal = (ms, signal) =>
  new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new DOMException('Aborted', 'AbortError'));
      return;
    }
    const timer = setTimeout(resolve, ms);
    signal?.addEventListener(
      'abort',
      () => {
        clearTimeout(timer);
        reject(new DOMException('Aborted', 'AbortError'));
      },
      { once: true }
    );
  });

export const AuthProvider = ({ children }) => {
  const { showToast } = useToast();
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(() => localStorage.getItem('token') || null);
  const [loading, setLoading] = useState(true);
  const [connectionError, setConnectionError] = useState(false);
  const [authRetryTick, setAuthRetryTick] = useState(0);
  const skipNextCheckRef = useRef(false);

  const clearSession = useCallback(() => {
    localStorage.removeItem('token');
    clearClientUsageCache();
    setToken(null);
    setUser(null);
    setConnectionError(false);
  }, []);

  const retryConnection = useCallback(() => {
    setConnectionError(false);
    setAuthRetryTick((n) => n + 1);
  }, []);

  const logout = useCallback(() => {
    // Revocar token_version en el servidor (keepalive evita cancelación al cerrar pestaña)
    if (localStorage.getItem('token')) {
      api.post('/auth/logout', {}, { keepalive: true }).catch(() => {});
    }
    clearSession();
  }, [clearSession]);

  // Despertar el backend en Render si no hay token; si hay token, precargar el chunk de DashboardPage en paralelo
  useEffect(() => {
    if (!localStorage.getItem('token')) {
      api.warmup();
    } else {
      import('../pages/DashboardPage').catch(() => {});
    }
  }, []);

  // Cierre automático limpio si el JWT vence o es revocado (401) durante una sesión activa
  useEffect(() => {
    const onUnauthorized = () => {
      if (localStorage.getItem('token')) {
        clearSession();
        showToast('Tu sesión venció. Inicia sesión nuevamente.', 'info');
      }
    };
    window.addEventListener('medisync:unauthorized', onUnauthorized);
    return () => window.removeEventListener('medisync:unauthorized', onUnauthorized);
  }, [clearSession, showToast]);

  useEffect(() => {
    if (skipNextCheckRef.current) {
      skipNextCheckRef.current = false;
      setLoading(false);
      return;
    }

    if (!token) {
      setLoading(false);
      return;
    }

    const controller = new AbortController();
    let cancelled = false;

    const checkAuth = async () => {
      setLoading(true);
      setConnectionError(false);
      for (let attempt = 0; attempt <= RETRY_DELAYS_MS.length; attempt += 1) {
        try {
          const res = await api.get('/auth/me', { signal: controller.signal });
          if (cancelled) return;
          if (res.success && res.user) {
            setUser(res.user);
            setConnectionError(false);
          }
          setLoading(false);
          return;
        } catch (err) {
          if (cancelled || err?.name === 'AbortError') return;

          // Solo cerrar sesión en 401 (medisync:unauthorized ya lo maneja); nunca en red/5xx (cold start)
          if (err?.status === 401) {
            setLoading(false);
            return;
          }

          if (attempt < RETRY_DELAYS_MS.length) {
            try {
              await waitWithSignal(RETRY_DELAYS_MS[attempt], controller.signal);
            } catch {
              return;
            }
          } else {
            setConnectionError(true);
            showToast('No pudimos conectar con el servidor. Puedes reintentar en unos segundos.', 'error');
            setLoading(false);
            return;
          }
        }
      }
    };

    checkAuth();

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [token, authRetryTick, showToast]);

  const login = useCallback(async (email, password) => {
    const res = await api.post('/auth/login', { email, password });
    if (res.token && res.user) {
      skipNextCheckRef.current = true;
      localStorage.setItem('token', res.token);
      setToken(res.token);
      setUser(res.user);
    }
    return res;
  }, []);

  const register = useCallback(async (nombre, email, password) => {
    const res = await api.post('/auth/register', { nombre, email, password });
    if (res.token && res.user) {
      skipNextCheckRef.current = true;
      localStorage.setItem('token', res.token);
      setToken(res.token);
      setUser(res.user);
    }
    return res;
  }, []);

  const loginWithGoogle = useCallback(async (googleToken, googleUser) => {
    const res = await api.post('/auth/google', { googleToken, googleUser });
    if (res.token && res.user) {
      skipNextCheckRef.current = true;
      localStorage.setItem('token', res.token);
      setToken(res.token);
      setUser(res.user);
    }
    return res;
  }, []);

  const updateUser = useCallback((updatedUser, newToken = null) => {
    if (newToken) {
      skipNextCheckRef.current = true;
      localStorage.setItem('token', newToken);
      setToken(newToken);
    }
    setUser((prev) => ({ ...prev, ...updatedUser }));
  }, []);

  const value = useMemo(
    () => ({ user, token, loading, connectionError, retryConnection, login, register, loginWithGoogle, updateUser, logout }),
    [user, token, loading, connectionError, retryConnection, login, register, loginWithGoogle, updateUser, logout]
  );

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth debe ser usado dentro de un AuthProvider');
  }
  return context;
};
