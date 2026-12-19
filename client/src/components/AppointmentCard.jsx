import React from 'react';
import { Calendar, Clock, MapPin, UserCheck, FileCheck, CalendarPlus, User, AlertTriangle } from 'lucide-react';
import { getAppointmentUrgency } from '../utils/dateUtils';

export const AppointmentCard = ({ cita, onClick }) => {
  const totalDocs = Number(cita.total_documentos) || 0;
  const completedDocs = Number(cita.documentos_completados) || 0;
  const missingDocs = Math.max(0, totalDocs - completedDocs);
  const progressPercentage = totalDocs > 0 ? Math.round((completedDocs / totalDocs) * 100) : 0;

  const urgency = getAppointmentUrgency(cita);
  const needsUrgentDocs = urgency && urgency.daysDiff >= 0 && urgency.daysDiff <= 3 && missingDocs > 0;

  const getBadgeClass = (estado) => {
    switch (estado) {
      case 'Completada': return 'badge-completada';
      case 'Cancelada': return 'badge-cancelada';
      default: return 'badge-pendiente';
    }
  };

  const handleOpenGoogleCalendar = (e) => {
    e.stopPropagation();
    if (cita.google_calendar_url) {
      window.open(cita.google_calendar_url, '_blank', 'noopener,noreferrer');
    }
  };

  return (
    <div
      className="glass-card"
      onClick={() => onClick(cita)}
      style={{
        cursor: 'pointer',
        marginBottom: '14px',
        position: 'relative',
        borderColor: urgency?.type === 'today' ? 'rgba(239, 68, 68, 0.45)' : undefined
      }}
    >
      {/* Fila superior: Badge de Paciente + Badge de Proximidad */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap', marginBottom: '8px' }}>
        {cita.familiar_nombre ? (
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '4px',
              padding: '3px 10px',
              borderRadius: 'var(--radius-full)',
              fontSize: '0.75rem',
              fontWeight: 800,
              background: `${cita.familiar_color || '#6366f1'}20`,
              color: cita.familiar_color || '#818cf8',
              border: `1px solid ${cita.familiar_color || '#6366f1'}40`
            }}
          >
            <User size={13} />
            <span>{cita.familiar_nombre} ({cita.familiar_parentesco})</span>
          </span>
        ) : (
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '4px',
              padding: '3px 10px',
              borderRadius: 'var(--radius-full)',
              fontSize: '0.75rem',
              fontWeight: 800,
              background: 'rgba(13, 148, 136, 0.15)',
              color: 'var(--primary-hover)',
              border: '1px solid rgba(13, 148, 136, 0.3)'
            }}
          >
            <span>👤 Cita Personal (Titular)</span>
          </span>
        )}

        {urgency && (
          <span className={`badge ${urgency.className}`} style={{ fontSize: '0.7rem', padding: '3px 9px' }}>
            {urgency.label}
          </span>
        )}
      </div>

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px', marginBottom: '10px' }}>
        <div>
          <span style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--secondary)', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
            {cita.especialidad}
          </span>
          <h3 style={{ fontSize: '1.05rem', fontWeight: 700, color: '#fff', marginTop: '2px' }}>
            {cita.titulo}
          </h3>
        </div>
        <span className={`badge ${getBadgeClass(cita.estado)}`}>
          {cita.estado}
        </span>
      </div>

      {/* Aviso de documentos faltantes en citas próximas */}
      {needsUrgentDocs && (
        <div style={{
          display: 'flex',
          alignItems: 'center',
          gap: '6px',
          padding: '6px 10px',
          marginBottom: '10px',
          borderRadius: 'var(--radius-sm)',
          background: 'rgba(245, 158, 11, 0.14)',
          border: '1px solid rgba(245, 158, 11, 0.35)',
          color: '#fcd34d',
          fontSize: '0.76rem',
          fontWeight: 700
        }}>
          <AlertTriangle size={14} style={{ flexShrink: 0 }} />
          <span>
            {missingDocs === 1
              ? 'Falta 1 documento por alistar antes de la cita'
              : `Faltan ${missingDocs} documentos por alistar antes de la cita`}
          </span>
        </div>
      )}

      <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: '12px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <UserCheck size={15} color="var(--primary)" />
          <span>Dr. {cita.doctor}</span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <Calendar size={15} color="var(--secondary)" />
            <span>{cita.fecha}</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <Clock size={15} color="var(--secondary)" />
            <span>{cita.hora}</span>
          </div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          <MapPin size={15} color="#f43f5e" />
          <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: '300px' }}>
            {cita.lugar}
          </span>
        </div>
      </div>

      {/* Botón rápido de Google Calendar Sync */}
      <div style={{ marginBottom: '10px' }}>
        <button
          type="button"
          onClick={handleOpenGoogleCalendar}
          style={{
            width: '100%',
            background: 'rgba(66, 133, 244, 0.15)',
            border: '1px solid rgba(66, 133, 244, 0.3)',
            color: '#60a5fa',
            borderRadius: 'var(--radius-sm)',
            padding: '6px 10px',
            fontSize: '0.78rem',
            fontWeight: 700,
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '6px',
            transition: 'all 0.2s ease'
          }}
        >
          <CalendarPlus size={14} />
          <span>Recordatorio en Google Calendar</span>
        </button>
      </div>

      {/* Progress Bar for Documents Checklist */}
      <div style={{ paddingTop: '10px', borderTop: '1px solid rgba(255,255,255,0.06)' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.78rem', marginBottom: '6px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '5px', color: 'var(--text-muted)' }}>
            <FileCheck size={14} color={progressPercentage === 100 ? 'var(--status-completed)' : 'var(--text-muted)'} />
            <span>Checklist Documentos</span>
          </div>
          <span style={{ fontWeight: 700, color: progressPercentage === 100 ? 'var(--status-completed)' : 'var(--text-main)' }}>
            {completedDocs} / {totalDocs} ({progressPercentage}%)
          </span>
        </div>
        <div style={{ width: '100%', height: '6px', background: 'rgba(255,255,255,0.08)', borderRadius: '3px', overflow: 'hidden' }}>
          <div
            style={{
              width: `${progressPercentage}%`,
              height: '100%',
              background: progressPercentage === 100 ? 'var(--status-completed)' : 'linear-gradient(90deg, var(--primary), var(--secondary))',
              transition: 'width 0.4s ease'
            }}
          />
        </div>
      </div>
    </div>
  );
};
