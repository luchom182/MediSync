import React from 'react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { BrandLogo } from './BrandLogo';
import { CalendarDays, ClipboardList, Users, FolderOpen, Plus, LogOut, Sun, Moon } from 'lucide-react';

const getInitials = (name) => {
  if (!name) return 'U';
  return name.trim().split(/\s+/).slice(0, 2).map((p) => p[0]?.toUpperCase() || '').join('');
};

const NAV_ITEMS = [
  { id: 'agenda', label: 'Agenda', icon: ClipboardList },
  { id: 'calendario', label: 'Calendario', icon: CalendarDays },
  { id: 'familia', label: 'Familia', icon: Users },
  { id: 'documentos', label: 'Documentos', icon: FolderOpen }
];

export const Navbar = ({
  activeTab,
  onChangeTab,
  onOpenCreateModal,
  onOpenProfile,
  counts = {}
}) => {
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();

  const renderAvatar = (size = 34) => (
    <div style={{
      width: `${size}px`,
      height: `${size}px`,
      borderRadius: '50%',
      backgroundColor: 'var(--brand)',
      color: '#F7F5F0',
      fontWeight: 700,
      fontSize: size < 34 ? '0.72rem' : '0.8rem',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      overflow: 'hidden',
      flexShrink: 0,
      border: '1px solid var(--border)'
    }}>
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
    </div>
  );

  return (
    <>
      {/* Sidebar de Escritorio */}
      <aside className="desktop-sidebar">
        <div>
          <div style={{ padding: '4px 6px 22px' }}>
            <BrandLogo size={36} subtitle="Agenda clínica familiar" />
          </div>

          <button
            type="button"
            onClick={onOpenCreateModal}
            className="btn-primary"
            style={{ width: '100%', marginBottom: '20px', padding: '11px 14px' }}
          >
            <Plus size={17} />
            <span>Nueva cita o examen</span>
          </button>

          <nav style={{ display: 'flex', flexDirection: 'column', gap: '4px' }} aria-label="Navegación principal">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              const badgeCount = counts[item.id];
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onChangeTab(item.id)}
                  className={`sidebar-nav-item ${isActive ? 'active' : ''}`}
                >
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '10px' }}>
                    <Icon size={18} />
                    <span>{item.label}</span>
                  </span>
                  {badgeCount !== undefined && badgeCount > 0 && (
                    <span className="sidebar-count">{badgeCount}</span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        <div style={{ borderTop: '1px solid var(--border)', paddingTop: '14px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0 4px' }}>
            <button
              type="button"
              onClick={toggleTheme}
              className="btn-ghost"
              style={{ fontSize: '0.8rem', padding: '6px 8px' }}
            >
              {theme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}
              <span>{theme === 'dark' ? 'Modo claro' : 'Modo oscuro'}</span>
            </button>

            <button
              type="button"
              onClick={logout}
              className="btn-ghost"
              style={{ fontSize: '0.8rem', padding: '6px 8px' }}
              title="Cerrar sesión"
            >
              <LogOut size={15} />
              <span>Salir</span>
            </button>
          </div>

          <button
            type="button"
            onClick={onOpenProfile}
            style={{
              width: '100%',
              display: 'flex',
              alignItems: 'center',
              gap: '10px',
              padding: '8px 10px',
              borderRadius: 'var(--radius-sm)',
              border: '1px solid var(--border)',
              backgroundColor: 'var(--bg-canvas)',
              cursor: 'pointer',
              textAlign: 'left'
            }}
          >
            {renderAvatar(34)}
            <div style={{ minWidth: 0, flex: 1 }}>
              <div style={{ fontSize: '0.84rem', fontWeight: 700, color: 'var(--ink-primary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                {user?.nombre || 'Mi cuenta'}
              </div>
              <div style={{ fontSize: '0.72rem', color: 'var(--ink-muted)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                {user?.email || ''}
              </div>
            </div>
          </button>
        </div>
      </aside>

      {/* Topbar Móvil limpia */}
      <header className="mobile-topbar">
        <BrandLogo size={28} />

        <div style={{ display: 'flex', alignItems: 'center', gap: '4px', flexShrink: 0 }}>
          <button
            type="button"
            onClick={onOpenCreateModal}
            className="btn-primary"
            style={{ padding: '6px 10px', fontSize: '0.78rem' }}
          >
            <Plus size={14} />
            <span>Nueva</span>
          </button>

          <button
            type="button"
            onClick={toggleTheme}
            className="btn-ghost"
            style={{ padding: '6px' }}
            aria-label="Cambiar tema"
          >
            {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
          </button>

          <button
            type="button"
            onClick={onOpenProfile}
            style={{ background: 'none', border: 'none', padding: 0, cursor: 'pointer', display: 'flex' }}
            aria-label="Abrir perfil"
          >
            {renderAvatar(30)}
          </button>

          <button
            type="button"
            onClick={logout}
            className="btn-ghost"
            style={{ padding: '6px' }}
            title="Cerrar sesión"
            aria-label="Cerrar sesión"
          >
            <LogOut size={15} />
          </button>
        </div>
      </header>

      {/* Barra de Navegación Inferior Móvil */}
      <nav className="mobile-bottombar" aria-label="Navegación móvil">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onChangeTab(item.id)}
              className={`mobile-tab ${isActive ? 'active' : ''}`}
            >
              <Icon size={19} />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>
    </>
  );
};
