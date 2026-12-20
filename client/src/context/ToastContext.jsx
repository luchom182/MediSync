import React, { createContext, useContext, useState, useCallback, useRef, useEffect, useMemo } from 'react';
import { CheckCircle2, AlertCircle, Info, X, AlertTriangle, Loader2 } from 'lucide-react';
import { useModalA11y } from '../hooks/useModalA11y';

const ToastContext = createContext();

// Componente hermano aislado para que toasts, confirmaciones y el waking banner nunca re-rendericen {children}
const ToastOverlays = ({ controllerRef }) => {
  const [toasts, setToasts] = useState([]);
  const [confirmState, setConfirmState] = useState(null);
  const [isServerWaking, setIsServerWaking] = useState(false);
  const confirmResolverRef = useRef(null);
  const confirmDialogRef = useRef(null);

  useEffect(() => {
    const handleWaking = (e) => {
      setIsServerWaking(Boolean(e.detail?.active));
    };
    window.addEventListener('medisync:waking', handleWaking);
    return () => window.removeEventListener('medisync:waking', handleWaking);
  }, []);

  const dismissToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback((message, type = 'info', duration = 3600) => {
    const id = `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev, { id, message, type }]);
    if (duration > 0) {
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, duration);
    }
  }, []);

  const confirm = useCallback(({ title = 'Confirmar acción', message, confirmText = 'Confirmar', cancelText = 'Cancelar', danger = true }) => {
    return new Promise((resolve) => {
      confirmResolverRef.current = resolve;
      setConfirmState({ title, message, confirmText, cancelText, danger });
    });
  }, []);

  controllerRef.current = { showToast, confirm };

  const handleConfirmChoice = useCallback((accepted) => {
    if (confirmResolverRef.current) {
      confirmResolverRef.current(accepted);
      confirmResolverRef.current = null;
    }
    setConfirmState(null);
  }, []);

  useModalA11y(Boolean(confirmState), () => handleConfirmChoice(false), confirmDialogRef);

  return (
    <>
      {/* Aviso amable si el servidor gratuito en Render tarda unos segundos en despertar */}
      {isServerWaking && (
        <div className="waking-banner" role="status">
          <Loader2 size={15} className="spin" style={{ flexShrink: 0 }} />
          <span>Conectando con el servidor seguro de MediSync...</span>
        </div>
      )}

      {/* Contenedor de Toasts */}
      <div className="toast-container" role="status" aria-live="polite">
        {toasts.map((toast) => (
          <div key={toast.id} className="toast-item">
            {toast.type === 'success' && <CheckCircle2 size={17} color="#52be96" style={{ flexShrink: 0 }} />}
            {toast.type === 'error' && <AlertCircle size={17} color="#f08080" style={{ flexShrink: 0 }} />}
            {toast.type === 'info' && <Info size={17} color="#e5b687" style={{ flexShrink: 0 }} />}
            <span style={{ flex: 1, fontSize: '0.84rem', fontWeight: 500 }}>{toast.message}</span>
            <button
              type="button"
              onClick={() => dismissToast(toast.id)}
              style={{ background: 'none', border: 'none', color: 'inherit', opacity: 0.75, cursor: 'pointer', minWidth: '28px', minHeight: '28px', padding: '4px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
              aria-label="Cerrar notificación"
            >
              <X size={15} />
            </button>
          </div>
        ))}
      </div>

      {/* Modal de Confirmación Editorial */}
      {confirmState && (
        <div className="modal-overlay" style={{ zIndex: 2000 }} onClick={() => handleConfirmChoice(false)}>
          <div
            ref={confirmDialogRef}
            tabIndex={-1}
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="confirm-modal-title"
            aria-describedby="confirm-modal-desc"
            className="modal-content"
            style={{ maxWidth: '400px' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '10px' }}>
              <div style={{
                width: '38px',
                height: '38px',
                borderRadius: '10px',
                background: confirmState.danger ? 'var(--status-cancelled-bg)' : 'var(--brand-soft)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0
              }}>
                <AlertTriangle size={19} color={confirmState.danger ? 'var(--status-cancelled)' : 'var(--brand)'} />
              </div>
              <h2 id="confirm-modal-title" className="font-serif" style={{ fontSize: '1.12rem', fontWeight: 600, color: 'var(--ink-primary)' }}>
                {confirmState.title}
              </h2>
            </div>

            <p id="confirm-modal-desc" style={{ fontSize: '0.88rem', color: 'var(--ink-secondary)', marginBottom: '20px', lineHeight: 1.55 }}>
              {confirmState.message}
            </p>

            <div style={{ display: 'flex', gap: '10px' }}>
              <button
                type="button"
                onClick={() => handleConfirmChoice(false)}
                className="btn-secondary"
                style={{ flex: 1 }}
              >
                {confirmState.cancelText}
              </button>
              <button
                type="button"
                onClick={() => handleConfirmChoice(true)}
                className={confirmState.danger ? 'btn-danger' : 'btn-primary'}
                style={{ flex: 1 }}
              >
                {confirmState.confirmText}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export const ToastProvider = ({ children }) => {
  const controllerRef = useRef(null);

  const showToast = useCallback((message, type = 'info', duration = 3600) => {
    controllerRef.current?.showToast(message, type, duration);
  }, []);

  const confirm = useCallback((options) => {
    if (!controllerRef.current) return Promise.resolve(false);
    return controllerRef.current.confirm(options);
  }, []);

  const value = useMemo(() => ({ showToast, confirm }), [showToast, confirm]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <ToastOverlays controllerRef={controllerRef} />
    </ToastContext.Provider>
  );
};

export const useToast = () => {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error('useToast debe ser usado dentro de un ToastProvider');
  }
  return context;
};
