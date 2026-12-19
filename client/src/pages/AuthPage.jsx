import React, { useState, useEffect, useRef } from 'react';
import { useAuth } from '../context/AuthContext';
import { HeartPulse, Lock, Mail, User, ShieldCheck } from 'lucide-react';

const isRealGoogleClientId = (id) => {
  if (!id || typeof id !== 'string') return false;
  const trimmed = id.trim();
  if (!trimmed || trimmed.includes('PEGA_AQUI') || trimmed.includes('tu_google_client_id')) return false;
  return trimmed.endsWith('.apps.googleusercontent.com');
};

export const AuthPage = () => {
  const { login, register, loginWithGoogle } = useAuth();
  const [isLogin, setIsLogin] = useState(true);
  const [formData, setFormData] = useState({
    nombre: '',
    email: '',
    password: ''
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [googleReady, setGoogleReady] = useState(false);
  const googleButtonRef = useRef(null);
  const loginWithGoogleRef = useRef(loginWithGoogle);
  loginWithGoogleRef.current = loginWithGoogle;

  const rawGoogleClientId = import.meta.env.VITE_GOOGLE_CLIENT_ID || '';
  const hasGoogleClientId = isRealGoogleClientId(rawGoogleClientId);

  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value
    });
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

  // Inicialización resiliente de Google Identity Services SDK (evita condición de carrera con async defer)
  useEffect(() => {
    if (!hasGoogleClientId) return;

    let cancelled = false;
    let attempts = 0;
    const maxAttempts = 40; // ~8 segundos máx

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

        btnContainer.innerHTML = '';
        gsi.renderButton(btnContainer, {
          theme: 'outline',
          size: 'large',
          width: Math.min(btnContainer.offsetWidth || 340, 352),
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

    if (initGoogle()) return;

    const timer = setInterval(() => {
      attempts += 1;
      if (initGoogle() || attempts >= maxAttempts) {
        clearInterval(timer);
      }
    }, 200);

    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [hasGoogleClientId, rawGoogleClientId]);

  return (
    <div style={{
      minHeight: '100vh',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      padding: '20px'
    }}>
      <div className="glass-card" style={{ width: '100%', maxWidth: '400px', padding: '28px 24px', borderRadius: 'var(--radius-lg)' }}>
        
        {/* Header Branding */}
        <div style={{ textAlign: 'center', marginBottom: '20px' }}>
          <div style={{
            width: '54px',
            height: '54px',
            borderRadius: '16px',
            background: 'linear-gradient(135deg, var(--primary), var(--secondary))',
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: '#fff',
            boxShadow: 'var(--shadow-glow)',
            marginBottom: '10px'
          }}>
            <HeartPulse size={30} />
          </div>
          <h1 style={{ fontSize: '1.5rem', fontWeight: 800, background: 'linear-gradient(90deg, #fff, var(--secondary))', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>
            MediSync
          </h1>
          <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>
            Gestión de Citas Médicas & Recordatorios en Google Calendar
          </p>
        </div>

        {/* Botón Oficial de Google Identity Services (contenedor vacío dedicado al SDK para no chocar con React DOM) */}
        {hasGoogleClientId && (
          <div style={{ marginBottom: '18px' }}>
            {!googleReady && (
              <div className="skeleton" style={{ width: '100%', height: '42px', borderRadius: '9999px' }} />
            )}
            <div
              ref={googleButtonRef}
              id="googleButtonContainer"
              style={{
                width: '100%',
                display: googleReady ? 'flex' : 'none',
                justifyContent: 'center',
                alignItems: 'center'
              }}
            />
          </div>
        )}

        {hasGoogleClientId && (
          <div style={{ display: 'flex', alignItems: 'center', margin: '14px 0', color: 'var(--text-dim)', fontSize: '0.78rem' }}>
            <div style={{ flex: 1, height: '1px', background: 'var(--border-color)' }} />
            <span style={{ padding: '0 10px', textTransform: 'uppercase', fontWeight: 600 }}>o usa tu correo</span>
            <div style={{ flex: 1, height: '1px', background: 'var(--border-color)' }} />
          </div>
        )}

        {/* Tab Switcher */}
        <div style={{
          display: 'grid',
          gridTemplateColumns: '1fr 1fr',
          background: 'rgba(15, 23, 42, 0.6)',
          padding: '4px',
          borderRadius: 'var(--radius-md)',
          marginBottom: '16px',
          border: '1px solid var(--border-color)'
        }}>
          <button
            type="button"
            onClick={() => { setIsLogin(true); setError(null); }}
            style={{
              padding: '8px',
              fontSize: '0.85rem',
              fontWeight: 700,
              border: 'none',
              borderRadius: 'var(--radius-sm)',
              cursor: 'pointer',
              background: isLogin ? 'var(--primary)' : 'transparent',
              color: isLogin ? '#fff' : 'var(--text-muted)',
              transition: 'all 0.2s ease'
            }}
          >
            Iniciar Sesión
          </button>
          <button
            type="button"
            onClick={() => { setIsLogin(false); setError(null); }}
            style={{
              padding: '8px',
              fontSize: '0.85rem',
              fontWeight: 700,
              border: 'none',
              borderRadius: 'var(--radius-sm)',
              cursor: 'pointer',
              background: !isLogin ? 'var(--primary)' : 'transparent',
              color: !isLogin ? '#fff' : 'var(--text-muted)',
              transition: 'all 0.2s ease'
            }}
          >
            Registrarse
          </button>
        </div>

        {error && (
          <div style={{
            padding: '10px 14px',
            background: 'rgba(239, 68, 68, 0.15)',
            border: '1px solid rgba(239, 68, 68, 0.3)',
            borderRadius: 'var(--radius-md)',
            color: '#f87171',
            fontSize: '0.85rem',
            marginBottom: '16px'
          }}>
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          {!isLogin && (
            <div>
              <label style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-muted)', display: 'block', marginBottom: '4px' }}>
                Nombre Completo
              </label>
              <div style={{ position: 'relative' }}>
                <User size={18} color="var(--text-dim)" style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)' }} />
                <input
                  type="text"
                  name="nombre"
                  placeholder="Tu nombre completo"
                  value={formData.nombre}
                  onChange={handleChange}
                  required={!isLogin}
                  className="input-field"
                  style={{ paddingLeft: '38px' }}
                />
              </div>
            </div>
          )}

          <div>
            <label style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-muted)', display: 'block', marginBottom: '4px' }}>
              Correo Electrónico
            </label>
            <div style={{ position: 'relative' }}>
              <Mail size={18} color="var(--text-dim)" style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)' }} />
              <input
                type="email"
                name="email"
                placeholder="ejemplo@gmail.com"
                value={formData.email}
                onChange={handleChange}
                required
                className="input-field"
                style={{ paddingLeft: '38px' }}
              />
            </div>
          </div>

          <div>
            <label style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-muted)', display: 'block', marginBottom: '4px' }}>
              Contraseña {!isLogin && <span style={{ color: 'var(--text-dim)', fontWeight: 400 }}>(mín. 8 caracteres)</span>}
            </label>
            <div style={{ position: 'relative' }}>
              <Lock size={18} color="var(--text-dim)" style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)' }} />
              <input
                type="password"
                name="password"
                placeholder="••••••••"
                value={formData.password}
                onChange={handleChange}
                minLength={!isLogin ? 8 : undefined}
                required
                className="input-field"
                style={{ paddingLeft: '38px' }}
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="btn-primary"
            style={{ width: '100%', marginTop: '6px', padding: '12px' }}
          >
            {loading ? (
              <span>Cargando...</span>
            ) : (
              <span>{isLogin ? 'Ingresar a MediSync' : 'Crear mi Cuenta'}</span>
            )}
          </button>
        </form>

        <div style={{ textAlign: 'center', marginTop: '18px', fontSize: '0.75rem', color: 'var(--text-dim)', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '4px' }}>
          <ShieldCheck size={14} color="var(--primary)" />
          <span>Autenticación OAuth 2.0 & JWT Segura</span>
        </div>
      </div>
    </div>
  );
};
