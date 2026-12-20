import React, { useState, useEffect, useRef } from 'react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { BrandLogo } from '../components/BrandLogo';
import { Lock, Mail, User, ShieldCheck, CalendarCheck2, FolderLock, Users, Sun, Moon } from 'lucide-react';

const isRealGoogleClientId = (id) => {
  if (!id || typeof id !== 'string') return false;
  const trimmed = id.trim();
  if (!trimmed || trimmed.includes('PEGA_AQUI') || trimmed.includes('tu_google_client_id')) return false;
  return trimmed.endsWith('.apps.googleusercontent.com');
};

export const AuthPage = () => {
  const { login, register, loginWithGoogle } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const [isLogin, setIsLogin] = useState(true);
  const [formData, setFormData] = useState({
    nombre: '',
    email: '',
    password: ''
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [googleReady, setGoogleReady] = useState(false);
  const [googleFailed, setGoogleFailed] = useState(false);
  const googleWrapperRef = useRef(null);
  const googleButtonRef = useRef(null);
  const loginWithGoogleRef = useRef(loginWithGoogle);
  loginWithGoogleRef.current = loginWithGoogle;

  const rawGoogleClientId = import.meta.env.VITE_GOOGLE_CLIENT_ID || '';
  const hasGoogleClientId = isRealGoogleClientId(rawGoogleClientId);

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);

    if (!isLogin) {
      if (!formData.nombre.trim()) {
        setError('El nombre completo es obligatorio.');
        return;
      }
      if (formData.password.length < 8) {
        setError('La contraseña debe tener al menos 8 caracteres.');
        return;
      }
    }

    setLoading(true);
    try {
      if (isLogin) {
        await login(formData.email.trim(), formData.password);
      } else {
        await register(formData.nombre.trim(), formData.email.trim(), formData.password);
      }
    } catch (err) {
      setError(err.message || 'Ocurrió un error al autenticar.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!hasGoogleClientId) return;

    let cancelled = false;
    let attempts = 0;
    const maxAttempts = 40;
    const GSI_SCRIPT_SRC = 'https://accounts.google.com/gsi/client';

    // Cargar dinámicamente Google Identity Services SDK solo en AuthPage cuando hay Client ID válido
    if (!window.google?.accounts?.id) {
      let script = document.querySelector(`script[src="${GSI_SCRIPT_SRC}"]`);
      if (!script) {
        script = document.createElement('script');
        script.src = GSI_SCRIPT_SRC;
        script.async = true;
        script.defer = true;
        document.head.appendChild(script);
      }
    }

    const initGoogle = () => {
      if (cancelled) return true;
      const gsi = window.google?.accounts?.id;
      const btnContainer = googleButtonRef.current;

      if (!gsi || !btnContainer) return false;

      try {
        gsi.initialize({
          client_id: rawGoogleClientId.trim(),
          callback: async (response) => {
            if (!response?.credential) {
              setError('No se recibió credencial de Google.');
              return;
            }
            setError(null);
            setLoading(true);
            try {
              await loginWithGoogleRef.current(response.credential);
            } catch (err) {
              setError(err.message || 'Error al validar credenciales con Google.');
            } finally {
              setLoading(false);
            }
          }
        });

        const availableWidth = googleWrapperRef.current?.clientWidth || 280;
        const buttonWidth = Math.max(220, Math.min(Math.floor(availableWidth), 340));

        btnContainer.innerHTML = '';
        gsi.renderButton(btnContainer, {
          theme: theme === 'dark' ? 'filled_black' : 'outline',
          size: 'large',
          width: buttonWidth,
          text: 'continue_with',
          shape: 'pill',
          locale: 'es'
        });

        setGoogleReady(true);
        return true;
      } catch (err) {
        console.warn('Google Identity SDK Notice:', err);
        return false;
      }
    };

    const handleResize = () => {
      if (window.google?.accounts?.id && googleButtonRef.current) {
        initGoogle();
      }
    };

    let resizeTimer;
    const onResize = () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(handleResize, 200);
    };
    window.addEventListener('resize', onResize);

    if (initGoogle()) {
      return () => {
        cancelled = true;
        clearTimeout(resizeTimer);
        window.removeEventListener('resize', onResize);
      };
    }

    const timer = setInterval(() => {
      attempts += 1;
      if (initGoogle()) {
        clearInterval(timer);
      } else if (attempts >= maxAttempts) {
        clearInterval(timer);
        if (!cancelled) setGoogleFailed(true);
      }
    }, 200);

    return () => {
      cancelled = true;
      clearInterval(timer);
      clearTimeout(resizeTimer);
      window.removeEventListener('resize', onResize);
    };
  }, [hasGoogleClientId, rawGoogleClientId, theme]);

  return (
    <div className="auth-layout">
      {/* Panel Editorial Izquierdo (visible en escritorio) */}
      <aside className="auth-editorial-panel">
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <svg width="38" height="38" viewBox="0 0 64 64" fill="none" aria-hidden="true">
            <rect width="64" height="64" rx="18" fill="rgba(247,245,240,0.14)" />
            <rect x="13" y="17" width="38" height="34" rx="9" stroke="#F7F5F0" strokeWidth="3.2" />
            <path d="M23 12V20M41 12V20" stroke="#F7F5F0" strokeWidth="3.2" strokeLinecap="round" />
            <path d="M32 27V41M25 34H39" stroke="#E5B687" strokeWidth="3.5" strokeLinecap="round" />
          </svg>
          <span className="font-serif" style={{ fontSize: '1.35rem', fontWeight: 700, letterSpacing: '-0.02em' }}>
            MediSync
          </span>
        </div>

        <div style={{ maxWidth: '440px', margin: '48px 0' }}>
          <p style={{ fontSize: '0.78rem', fontWeight: 700, letterSpacing: '0.12em', textTransform: 'uppercase', color: '#F2CFA8', marginBottom: '14px' }}>
            Agenda Clínica Familiar
          </p>
          <h2 className="font-serif" style={{ fontSize: '2.55rem', fontWeight: 600, lineHeight: 1.12, letterSpacing: '-0.025em', marginBottom: '18px' }}>
            La salud de tu familia, en calma y siempre a mano.
          </h2>
          <p style={{ fontSize: '0.96rem', lineHeight: 1.65, color: 'rgba(247, 245, 240, 0.82)', marginBottom: '34px' }}>
            Centraliza consultas, exámenes, controles por agendar y órdenes médicas de tus seres queridos sin perder un solo documento antes de llegar al consultorio.
          </p>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: '12px' }}>
              <div style={{ width: '34px', height: '34px', borderRadius: '10px', background: 'rgba(247,245,240,0.12)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                <Users size={17} color="#E5B687" />
              </div>
              <div>
                <h3 style={{ fontSize: '0.92rem', fontWeight: 700 }}>Núcleo familiar organizado</h3>
                <p style={{ fontSize: '0.82rem', color: 'rgba(247,245,240,0.72)' }}>Lleva tus citas y las de tu madre, pareja o hijos desde una sola cuenta.</p>
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'flex-start', gap: '12px' }}>
              <div style={{ width: '34px', height: '34px', borderRadius: '10px', background: 'rgba(247,245,240,0.12)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                <FolderLock size={17} color="#E5B687" />
              </div>
              <div>
                <h3 style={{ fontSize: '0.92rem', fontWeight: 700 }}>Bóveda privada de órdenes y PDFs</h3>
                <p style={{ fontSize: '0.82rem', color: 'rgba(247,245,240,0.72)' }}>Adjunta fotos o PDFs en almacenamiento privado con enlaces temporales seguros.</p>
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'flex-start', gap: '12px' }}>
              <div style={{ width: '34px', height: '34px', borderRadius: '10px', background: 'rgba(247,245,240,0.12)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                <CalendarCheck2 size={17} color="#E5B687" />
              </div>
              <div>
                <h3 style={{ fontSize: '0.92rem', fontWeight: 700 }}>Recordatorios en Google Calendar</h3>
                <p style={{ fontSize: '0.82rem', color: 'rgba(247,245,240,0.72)' }}>Envía cada cita con hora exacta y nombre del familiar a tu calendario en un toque.</p>
              </div>
            </div>
          </div>
        </div>

        <p style={{ fontSize: '0.78rem', color: 'rgba(247, 245, 240, 0.78)' }}>
          Privacidad protegida con acceso autenticado y enlaces firmados.
        </p>
      </aside>

      {/* Panel Derecho: Formulario limpio */}
      <main className="auth-form-panel">
        <div className="auth-topbar">
          <button
            type="button"
            onClick={toggleTheme}
            className="btn-secondary"
            style={{ padding: '6px 12px', fontSize: '0.78rem' }}
            title={theme === 'dark' ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
          >
            {theme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}
            <span>{theme === 'dark' ? 'Modo claro' : 'Modo oscuro'}</span>
          </button>
        </div>

        <div className="auth-card">
          <div style={{ textAlign: 'center', marginBottom: '22px' }}>
            <div style={{ display: 'inline-flex', marginBottom: '12px' }}>
              <BrandLogo size={42} showWordmark={false} />
            </div>
            <h1 className="font-serif" style={{ fontSize: '1.5rem', fontWeight: 600, color: 'var(--ink-primary)', letterSpacing: '-0.02em' }}>
              {isLogin ? 'Bienvenido a MediSync' : 'Crea tu cuenta familiar'}
            </h1>
            <p style={{ fontSize: '0.84rem', color: 'var(--ink-muted)', marginTop: '4px' }}>
              {isLogin ? 'Accede a tus citas, exámenes y documentos clínicos.' : 'Empieza a organizar tus citas médicas en segundos.'}
            </p>
          </div>

          {hasGoogleClientId && !googleFailed && (
            <div ref={googleWrapperRef} style={{ width: '100%', marginBottom: '18px' }}>
              {!googleReady && (
                <div className="skeleton" style={{ width: '100%', height: '44px', borderRadius: '9999px' }} />
              )}
              <div
                ref={googleButtonRef}
                id="googleButtonContainer"
                style={{
                  width: '100%',
                  minHeight: googleReady ? '44px' : 0,
                  display: googleReady ? 'flex' : 'none',
                  justifyContent: 'center',
                  alignItems: 'center'
                }}
              />
            </div>
          )}

          {hasGoogleClientId && !googleFailed && (
            <div style={{ display: 'flex', alignItems: 'center', margin: '16px 0', color: 'var(--ink-muted)', fontSize: '0.75rem' }}>
              <div style={{ flex: 1, height: '1px', background: 'var(--border)' }} />
              <span style={{ padding: '0 12px', fontWeight: 600 }}>o continúa con correo</span>
              <div style={{ flex: 1, height: '1px', background: 'var(--border)' }} />
            </div>
          )}

          {/* Switcher */}
          <div style={{
            display: 'grid',
            gridTemplateColumns: '1fr 1fr',
            background: 'var(--bg-subtle)',
            padding: '4px',
            borderRadius: 'var(--radius-sm)',
            marginBottom: '16px'
          }}>
            <button
              type="button"
              aria-pressed={isLogin}
              onClick={() => { setIsLogin(true); setError(null); }}
              style={{
                padding: '8px',
                fontSize: '0.84rem',
                fontWeight: 600,
                border: 'none',
                borderRadius: '7px',
                cursor: 'pointer',
                background: isLogin ? 'var(--bg-surface)' : 'transparent',
                color: isLogin ? 'var(--ink-primary)' : 'var(--ink-muted)',
                boxShadow: isLogin ? 'var(--shadow-xs)' : 'none',
                transition: 'all 0.15s ease'
              }}
            >
              Iniciar sesión
            </button>
            <button
              type="button"
              aria-pressed={!isLogin}
              onClick={() => { setIsLogin(false); setError(null); }}
              style={{
                padding: '8px',
                fontSize: '0.84rem',
                fontWeight: 600,
                border: 'none',
                borderRadius: '7px',
                cursor: 'pointer',
                background: !isLogin ? 'var(--bg-surface)' : 'transparent',
                color: !isLogin ? 'var(--ink-primary)' : 'var(--ink-muted)',
                boxShadow: !isLogin ? 'var(--shadow-xs)' : 'none',
                transition: 'all 0.15s ease'
              }}
            >
              Crear cuenta
            </button>
          </div>

          {error && (
            <div role="alert" style={{
              padding: '10px 13px',
              background: 'var(--status-cancelled-bg)',
              color: 'var(--status-cancelled)',
              borderRadius: 'var(--radius-sm)',
              fontSize: '0.84rem',
              fontWeight: 600,
              marginBottom: '14px'
            }}>
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            {!isLogin && (
              <div>
                <label htmlFor="auth-nombre" className="field-label">Nombre completo</label>
                <div style={{ position: 'relative' }}>
                  <User size={16} color="var(--ink-muted)" style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)' }} />
                  <input
                    id="auth-nombre"
                    type="text"
                    name="nombre"
                    autoComplete="name"
                    placeholder="Tu nombre completo"
                    value={formData.nombre}
                    onChange={handleChange}
                    required={!isLogin}
                    className="input-field"
                    style={{ paddingLeft: '36px' }}
                  />
                </div>
              </div>
            )}

            <div>
              <label htmlFor="auth-email" className="field-label">Correo electrónico</label>
              <div style={{ position: 'relative' }}>
                <Mail size={16} color="var(--ink-muted)" style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)' }} />
                <input
                  id="auth-email"
                  type="email"
                  name="email"
                  autoComplete="email"
                  placeholder="ejemplo@gmail.com"
                  value={formData.email}
                  onChange={handleChange}
                  required
                  className="input-field"
                  style={{ paddingLeft: '36px' }}
                />
              </div>
            </div>

            <div>
              <label htmlFor="auth-password" className="field-label">
                Contraseña {!isLogin && <span style={{ color: 'var(--ink-muted)', fontWeight: 400 }}>(mín. 8 caracteres)</span>}
              </label>
              <div style={{ position: 'relative' }}>
                <Lock size={16} color="var(--ink-muted)" style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)' }} />
                <input
                  id="auth-password"
                  type="password"
                  name="password"
                  autoComplete={isLogin ? 'current-password' : 'new-password'}
                  placeholder="••••••••"
                  value={formData.password}
                  onChange={handleChange}
                  minLength={!isLogin ? 8 : undefined}
                  required
                  className="input-field"
                  style={{ paddingLeft: '36px' }}
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="btn-primary"
              style={{ width: '100%', marginTop: '6px', padding: '11px' }}
            >
              {loading ? 'Ingresando...' : isLogin ? 'Ingresar a MediSync' : 'Crear mi cuenta'}
            </button>
          </form>

          <div style={{ textAlign: 'center', marginTop: '18px', fontSize: '0.75rem', color: 'var(--ink-muted)', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '5px' }}>
            <ShieldCheck size={14} color="var(--brand)" />
            <span>Sesión cifrada con OAuth 2.0 y JWT</span>
          </div>
        </div>
      </main>
    </div>
  );
};
