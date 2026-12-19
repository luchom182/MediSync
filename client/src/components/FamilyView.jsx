import React from 'react';
import { UserPlus, ArrowRight, ShieldCheck, CalendarCheck2, Clock } from 'lucide-react';

const getInitials = (name) => {
  if (!name) return 'F';
  return name.trim().split(/\s+/).slice(0, 2).map((p) => p[0]?.toUpperCase() || '').join('');
};

export const FamilyView = ({
  user,
  familiares,
  citas,
  onOpenFamilyManager,
  onInspectPatientAgenda
}) => {
  const getStatsFor = (familiarId) => {
    const list = citas.filter((c) =>
      familiarId === 'titular' ? !c.familiar_id : String(c.familiar_id) === String(familiarId)
    );
    return {
      total: list.length,
      pendientes: list.filter((c) => c.estado === 'Pendiente' || c.estado === 'Por agendar').length,
      completadas: list.filter((c) => c.estado === 'Completada').length
    };
  };

  const titularStats = getStatsFor('titular');

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Núcleo familiar</h1>
          <p className="page-subtitle">
            Administra a las personas a tu cargo y consulta su agenda médica por separado.
          </p>
        </div>

        <button type="button" onClick={onOpenFamilyManager} className="btn-primary">
          <UserPlus size={16} />
          <span>Gestionar familiares</span>
        </button>
      </div>

      <div className="cards-grid two-col">
        {/* Tarjeta del Titular */}
        <div className="surface-card" style={{ padding: '18px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <div style={{
              width: '44px',
              height: '44px',
              borderRadius: '50%',
              backgroundColor: 'var(--brand)',
              color: '#F7F5F0',
              fontWeight: 700,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
              overflow: 'hidden'
            }}>
              {user?.avatar_url ? (
                <img src={user.avatar_url} alt={user.nombre} referrerPolicy="no-referrer" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
              ) : (
                <span>{getInitials(user?.nombre)}</span>
              )}
            </div>
            <div style={{ minWidth: 0 }}>
              <h3 style={{ fontSize: '1rem', fontWeight: 700, color: 'var(--ink-primary)' }}>{user?.nombre}</h3>
              <span className="pill pill-urgency-soon" style={{ marginTop: '3px' }}>
                <ShieldCheck size={12} />
                <span>Titular de cuenta</span>
              </span>
            </div>
          </div>

          <div style={{ display: 'flex', gap: '14px', fontSize: '0.8rem', color: 'var(--ink-secondary)' }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
              <Clock size={14} color="var(--status-pending)" />
              <strong className="tabular-nums">{titularStats.pendientes}</strong> activas
            </span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
              <CalendarCheck2 size={14} color="var(--status-completed)" />
              <strong className="tabular-nums">{titularStats.completadas}</strong> realizadas
            </span>
          </div>

          <button
            type="button"
            onClick={() => onInspectPatientAgenda('titular')}
            className="btn-secondary"
            style={{ width: '100%', justifyContent: 'space-between' }}
          >
            <span>Ver mis citas</span>
            <ArrowRight size={15} />
          </button>
        </div>

        {/* Tarjetas de Familiares */}
        {familiares.map((fam) => {
          const stats = getStatsFor(fam.id);
          const color = fam.color_tag || '#C86D3B';
          return (
            <div
              key={fam.id}
              className="surface-card"
              style={{ padding: '18px', display: 'flex', flexDirection: 'column', gap: '14px', borderTop: `3px solid ${color}` }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                <div style={{
                  width: '44px',
                  height: '44px',
                  borderRadius: '50%',
                  backgroundColor: color,
                  color: '#ffffff',
                  fontWeight: 700,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0
                }}>
                  {getInitials(fam.nombre)}
                </div>
                <div style={{ minWidth: 0 }}>
                  <h3 style={{ fontSize: '1rem', fontWeight: 700, color: 'var(--ink-primary)' }}>{fam.nombre}</h3>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginTop: '3px', flexWrap: 'wrap' }}>
                    <span className="pill pill-tipo">{fam.parentesco}</span>
                    {fam.documento_identidad && (
                      <span style={{ fontSize: '0.74rem', color: 'var(--ink-muted)' }} className="tabular-nums">
                        Doc. {fam.documento_identidad}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <div style={{ display: 'flex', gap: '14px', fontSize: '0.8rem', color: 'var(--ink-secondary)' }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                  <Clock size={14} color="var(--status-pending)" />
                  <strong className="tabular-nums">{stats.pendientes}</strong> activas
                </span>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                  <CalendarCheck2 size={14} color="var(--status-completed)" />
                  <strong className="tabular-nums">{stats.completadas}</strong> realizadas
                </span>
              </div>

              <button
                type="button"
                onClick={() => onInspectPatientAgenda(String(fam.id))}
                className="btn-secondary"
                style={{ width: '100%', justifyContent: 'space-between' }}
              >
                <span>Ver agenda de {fam.nombre.split(' ')[0]}</span>
                <ArrowRight size={15} />
              </button>
            </div>
          );
        })}
      </div>

      {familiares.length === 0 && (
        <div className="surface-card" style={{ padding: '28px 20px', textAlign: 'center', marginTop: '14px' }}>
          <p style={{ fontSize: '0.9rem', color: 'var(--ink-secondary)', marginBottom: '12px' }}>
            Aún no has agregado integrantes de tu familia (madre, padre, pareja o hijos).
          </p>
          <button type="button" onClick={onOpenFamilyManager} className="btn-primary">
            <UserPlus size={16} />
            <span>Agregar primer familiar</span>
          </button>
        </div>
      )}
    </div>
  );
};
