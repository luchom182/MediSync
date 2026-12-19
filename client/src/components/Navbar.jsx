import React from 'react';
import { useAuth } from '../context/AuthContext';
import { Calendar, LogOut, PlusCircle, Users } from 'lucide-react';

const getInitials = (name) => {
  if (!name) return 'U';
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('');
};

export const Navbar = ({ onOpenCreateModal, onOpenFamilyManager, onOpenProfile }) => {
  const { user, logout } = useAuth();

  return (
    <header className="navbar-header" style={{
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      padding: '14px 16px',
      borderBottom: '1px solid var(--border-color)',
      background: 'rgba(15, 23, 42, 0.92)',
      position: 'sticky',
      top: 0,
      zIndex: 100
    }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
        <div style={{
          width: '36px',
          height: '36px',
          borderRadius: '10px',
          background: 'linear-gradient(135deg, var(--primary), var(--secondary))',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          color: '#fff',
          boxShadow: 'var(--shadow-glow)'
        }}>
          <Calendar size={20} />
        </div>
        <div>
          <h1 style={{ fontSize: '1.1rem', fontWeight: 800, background: 'linear-gradient(90deg, #fff, var(--secondary))', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>
            MediSync
          </h1>
          <p style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>& Docs Checklist</p>
        </div>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
        <button
          onClick={onOpenFamilyManager}
          className="btn-secondary"
          style={{ padding: '7px 10px', fontSize: '0.8rem', borderColor: 'var(--border-accent)', background: 'rgba(99, 102, 241, 0.15)', color: '#818cf8' }}
          title="Núcleo Familiar"
        >
          <Users size={15} />
          <span>Familia</span>
        </button>

        <button
          onClick={onOpenCreateModal}
          className="btn-primary"
          style={{ padding: '7px 12px', fontSize: '0.82rem' }}
          title="Nueva Cita"
        >
          <PlusCircle size={15} />
          <span>Agendar</span>
        </button>

        {/* Botón de Avatar / Perfil */}
        <button
          onClick={onOpenProfile}
          title={`Perfil de ${user?.nombre || 'Usuario'}`}
          aria-label="Abrir perfil"
          style={{
            width: '34px',
            height: '34px',
            borderRadius: '50%',
            padding: 0,
            border: '2px solid var(--border-accent)',
            background: 'linear-gradient(135deg, var(--primary), var(--accent))',
            color: '#fff',
            fontWeight: 800,
            fontSize: '0.76rem',
            cursor: 'pointer',
            overflow: 'hidden',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0
          }}
        >
          {user?.avatar_url ? (
            <img
              src={user.avatar_url}
              alt={user.nombre || 'Avatar'}
              referrerPolicy="no-referrer"
              style={{ width: '100%', height: '100%', objectFit: 'cover' }}
            />
          ) : (
            <span>{getInitials(user?.nombre)}</span>
          )}
        </button>

        <button
          onClick={logout}
          className="btn-secondary"
          style={{ padding: '7px', borderRadius: '10px' }}
          title="Cerrar Sesión"
        >
          <LogOut size={15} color="var(--text-muted)" />
        </button>
      </div>
    </header>
  );
};
