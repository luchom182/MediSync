import React from 'react';
import { ThemeProvider } from './context/ThemeContext';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import { AuthPage } from './pages/AuthPage';
import { DashboardPage } from './pages/DashboardPage';
import { BrandLogo } from './components/BrandLogo';

class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, errorMessage: error?.message || 'Error inesperado en la interfaz.' };
  }

  componentDidCatch(error, info) {
    console.error('[UI ERROR BOUNDARY]:', error, info);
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

const AppContent = () => {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '24px' }}>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '14px' }}>
          <BrandLogo size={44} showWordmark={false} />
          <p style={{ fontSize: '0.88rem', fontWeight: 600, color: 'var(--ink-muted)' }}>
            Preparando tu agenda clínica...
          </p>
        </div>
      </div>
    );
  }

  return user ? <DashboardPage /> : <AuthPage />;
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
