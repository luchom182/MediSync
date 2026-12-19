import React, { useState, useEffect, useRef } from 'react';
import { X, User, Mail, Lock, Save, ShieldCheck } from 'lucide-react';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { getInitials } from '../utils/formatters';
import { StorageUsageCard } from './StorageUsageCard';
import { useModalA11y } from '../hooks/useModalA11y';

export const ProfileModal = ({ isOpen, refreshKey = 0, onClose }) => {
  const { user, updateUser } = useAuth();
  const { showToast } = useToast();
  const [nombre, setNombre] = useState('');
  const [currentPassword, setCurrentPassword] = useState('');
  const [password, setPassword] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (isOpen && user) {
      setNombre(user.nombre || '');
      setCurrentPassword('');
      setPassword('');
      setError(null);
    }
  }, [isOpen, user]);

  const dialogRef = useRef(null);
  useModalA11y(isOpen, onClose, dialogRef);

  if (!isOpen || !user) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);

    if (!nombre.trim()) {
      setError('El nombre no puede quedar vacío.');
      return;
    }

    if (password) {
      if (!currentPassword) {
        setError('Debes ingresar tu contraseña actual para establecer una nueva contraseña.');
        return;
      }
      if (password.length < 8) {
        setError('La nueva contraseña debe tener al menos 8 caracteres.');
        return;
      }
    }

    setSaving(true);
    try {
      const payload = { nombre: nombre.trim() };
      if (password) {
        payload.currentPassword = currentPassword;
        payload.password = password;
      }

      const res = await api.put('/users/profile', payload);
      if (res.success && res.user) {
        updateUser(res.user, res.token || null);
        showToast(res.message || 'Perfil actualizado correctamente.', 'success');
        setCurrentPassword('');
        setPassword('');
        onClose();
      }
    } catch (err) {
      setError(err.message || 'Error al actualizar perfil.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div
        ref={dialogRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="profile-modal-title"
        className="modal-content"
        onClick={(e) => e.stopPropagation()}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
          <h2 id="profile-modal-title" className="font-serif" style={{ fontSize: '1.3rem', fontWeight: 600, color: 'var(--ink-primary)' }}>
            Mi perfil
          </h2>
          <button type="button" onClick={onClose} className="btn-ghost" style={{ minWidth: '40px', minHeight: '40px', padding: '8px' }} aria-label="Cerrar">
            <X size={19} />
          </button>
        </div>

        <div style={{
          display: 'flex',
          alignItems: 'center',
          gap: '14px',
          padding: '14px',
          backgroundColor: 'var(--bg-canvas)',
          border: '1px solid var(--border)',
          borderRadius: 'var(--radius-sm)',
          marginBottom: '18px'
        }}>
          {user.avatar_url ? (
            <img
              src={user.avatar_url}
              alt={user.nombre}
              referrerPolicy="no-referrer"
              style={{ width: '50px', height: '50px', borderRadius: '50%', objectFit: 'cover', border: '1px solid var(--border)', flexShrink: 0 }}
            />
          ) : (
            <div style={{
              width: '50px',
              height: '50px',
              borderRadius: '50%',
              backgroundColor: 'var(--brand)',
              color: '#F7F5F0',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '1.05rem',
              fontWeight: 700,
              flexShrink: 0
            }}>
              {getInitials(user.nombre)}
            </div>
          )}
          <div style={{ minWidth: 0 }}>
            <h3 style={{ fontSize: '0.98rem', fontWeight: 700, color: 'var(--ink-primary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              {user.nombre}
            </h3>
            <div style={{ display: 'flex', alignItems: 'center', gap: '5px', fontSize: '0.8rem', color: 'var(--ink-muted)', marginTop: '2px' }}>
              <Mail size={13} style={{ flexShrink: 0 }} />
              <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{user.email}</span>
            </div>
          </div>
        </div>

        {error && (
          <div role="alert" style={{ padding: '10px 13px', backgroundColor: 'var(--status-cancelled-bg)', color: 'var(--status-cancelled)', borderRadius: 'var(--radius-sm)', fontSize: '0.84rem', fontWeight: 600, marginBottom: '14px' }}>
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '13px' }}>
          <div>
            <label htmlFor="profile-nombre" className="field-label">Nombre completo</label>
            <div style={{ position: 'relative' }}>
              <User size={16} color="var(--ink-muted)" style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)' }} />
              <input
                id="profile-nombre"
                type="text"
                value={nombre}
                onChange={(e) => setNombre(e.target.value)}
                required
                className="input-field"
                style={{ paddingLeft: '36px' }}
              />
            </div>
          </div>

          <div>
            <label htmlFor="profile-current-password" className="field-label">
              Contraseña actual <span style={{ color: 'var(--ink-muted)', fontWeight: 400 }}>{password ? '(obligatoria)' : '(solo si cambias tu contraseña)'}</span>
            </label>
            <div style={{ position: 'relative' }}>
              <Lock size={16} color="var(--ink-muted)" style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)' }} />
              <input
                id="profile-current-password"
                type="password"
                name="currentPassword"
                autoComplete="current-password"
                placeholder="Ingresa tu contraseña actual"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                required={Boolean(password)}
                className="input-field"
                style={{ paddingLeft: '36px' }}
              />
            </div>
          </div>

          <div>
            <label htmlFor="profile-new-password" className="field-label">
              Nueva contraseña <span style={{ color: 'var(--ink-muted)', fontWeight: 400 }}>(opcional, mín. 8 caracteres)</span>
            </label>
            <div style={{ position: 'relative' }}>
              <Lock size={16} color="var(--ink-muted)" style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)' }} />
              <input
                id="profile-new-password"
                type="password"
                name="newPassword"
                autoComplete="new-password"
                placeholder="Déjalo vacío para mantener la actual"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                minLength={password ? 8 : undefined}
                className="input-field"
                style={{ paddingLeft: '36px' }}
              />
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.76rem', color: 'var(--ink-muted)' }}>
            <ShieldCheck size={14} color="var(--brand)" />
            <span>Tus citas, familiares y archivos médicos son privados en tu cuenta.</span>
          </div>

          <div style={{ display: 'flex', gap: '10px', marginTop: '6px' }}>
            <button type="button" onClick={onClose} className="btn-secondary" style={{ flex: 1 }}>
              Cancelar
            </button>
            <button type="submit" disabled={saving} className="btn-primary" style={{ flex: 1 }}>
              <Save size={15} />
              <span>{saving ? 'Guardando...' : 'Guardar perfil'}</span>
            </button>
          </div>
        </form>

        <div style={{ marginTop: '18px', paddingTop: '16px', borderTop: '1px solid var(--border)' }}>
          <StorageUsageCard compact refreshKey={refreshKey} />
        </div>
      </div>
    </div>
  );
};
