import React, { Suspense, lazy } from 'react';
import { ThemeProvider } from './context/ThemeContext';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import { BrandLogo } from './components/BrandLogo';

const AuthPage = lazy(() => import('./pages/AuthPage').then((m) => ({ default: m.AuthPage })));
const DashboardPage = lazy(() => import('./pages/DashboardPage').then((m) => ({ default: m.DashboardPage })));

class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error) {
    const rawMsg = error?.message || '';
    const isChunkError =
      error?.name === 'ChunkLoadError' ||
      /dynamically imported module|Loading chunk|Importing a module script failed/i.test(rawMsg);
    return {
      hasError: true,
      isChunkError,
      errorMessage: isChunkError
        ? 'Se publicó una nueva versión de MediSync. Recarga para cargar los módulos actualizados.'
        : rawMsg || 'Error inesperado en la interfaz.'
    };
  }

  componentDidCatch(error, info) {
    console.error('[UI ERROR BOUNDARY]:', error, info);
    if (this.state.isChunkError && !sessionStorage.getItem('medisync_chunk_reloaded')) {
      sessionStorage.setItem('medisync_chunk_reloaded', '1');
      window.location.reload();
    }
  }

  render() {
    if (this.state.hasError) {
      return (
        <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '20px' }}>
          <div className="surface-card" style={{ maxWidth: '400px', width: '100%', textAlign: 'center', padding: '28px 24px' }}>
            <h2 className="font-serif" style={{ fontSize: '1.2rem', fontWeight: 600, color: 'var(--ink-primary)', marginBottom: '8px' }}>
              Ocurrió un problema al mostrar la pantalla
            </h2>
            <p style={{ fontSize: '0.86rem', color: 'var(--ink-secondary)', marginBottom: '18px' }}>
              {this.state.errorMessage}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="btn-primary"
              style={{ width: '100%' }}
            >
              Recargar MediSync
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

const FullscreenLoader = () => (
  <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '24px' }}>
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '14px' }}>
      <BrandLogo size={44} showWordmark={false} />
      <p style={{ fontSize: '0.88rem', fontWeight: 600, color: 'var(--ink-muted)' }}>
        Preparando tu agenda clínica...
      </p>
    </div>
  </div>
);

const AppContent = () => {
  const { user, token, loading, connectionError, retryConnection, logout } = useAuth();

  if (loading) {
    return <FullscreenLoader />;
  }

  if (!user && token && connectionError) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '20px' }}>
        <div role="alert" className="surface-card" style={{ maxWidth: '400px', width: '100%', textAlign: 'center', padding: '28px 24px' }}>
          <div style={{ display: 'inline-flex', marginBottom: '12px' }}>
            <BrandLogo size={42} showWordmark={false} />
          </div>
          <h1 className="font-serif" style={{ fontSize: '1.25rem', fontWeight: 600, color: 'var(--ink-primary)', marginBottom: '8px' }}>
            No pudimos conectar con el servidor
          </h1>
          <p style={{ fontSize: '0.86rem', color: 'var(--ink-secondary)', marginBottom: '18px' }}>
            Tu sesión sigue guardada. El servidor puede estar despertando o sin conexión temporalmente.
          </p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <button type="button" onClick={retryConnection} className="btn-primary" style={{ width: '100%' }}>
              Reintentar conexión
            </button>
            <button type="button" onClick={logout} className="btn-secondary" style={{ width: '100%' }}>
              Cambiar de cuenta
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <Suspense fallback={<FullscreenLoader />}>
      {user ? <DashboardPage /> : <AuthPage />}
    </Suspense>
  );
};

export default function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider>
        <ToastProvider>
          <AuthProvider>
            <AppContent />
          </AuthProvider>
        </ToastProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}
