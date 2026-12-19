import React from 'react';
import { MapPin, Stethoscope, FileCheck2, CalendarPlus, Paperclip, AlertTriangle, Clock, Pill } from 'lucide-react';
import { getAppointmentUrgency, formatDateParts, formatHourShort } from '../utils/dateUtils';
import { getEstadoLabel } from '../utils/constants';

const getStatusClass = (estado) => {
  switch (estado) {
    case 'Completada': return 'pill-completada';
    case 'Cancelada': return 'pill-cancelada';
    case 'Por agendar': return 'pill-por-agendar';
    default: return 'pill-pendiente';
  }
};

export const AppointmentCard = React.memo(({ cita, onClick }) => {
  const totalDocs = Number(cita.total_documentos) || 0;
  const completedDocs = Number(cita.documentos_completados) || 0;
  const attachedFiles = Number(cita.archivos_adjuntos) || 0;
  const missingDocs = Math.max(0, totalDocs - completedDocs);
  const progressPct = totalDocs > 0 ? Math.round((completedDocs / totalDocs) * 100) : 0;

  const urgency = getAppointmentUrgency(cita);
  const dateParts = formatDateParts(cita.fecha);
  const isMedicamento = cita.tipo === 'Medicamento';
  const needsUrgentDocs = urgency && urgency.daysDiff >= 0 && urgency.daysDiff <= 3 && missingDocs > 0;
  const patientColor = cita.familiar_color || 'var(--brand)';

  const handleOpenGoogleCalendar = (e) => {
    e.stopPropagation();
    if (cita.google_calendar_url) {
      window.open(cita.google_calendar_url, '_blank', 'noopener,noreferrer');
    }
  };

  return (
    <article
      className={`pass-card ${urgency?.type === 'today' ? 'is-today' : ''}`}
      onClick={() => onClick(cita)}
    >
      {/* Talón izquierdo: Fecha y Hora */}
      <div className="pass-date-stub">
        {dateParts ? (
          <>
            <span className="pass-day">{dateParts.day}</span>
            <span className="pass-month">{dateParts.monthShort}</span>
            {cita.hora ? (
              <span className="pass-time">{formatHourShort(cita.hora)}</span>
            ) : (
              <span style={{ fontSize: '0.68rem', color: 'var(--ink-muted)', marginTop: '6px' }}>{dateParts.year}</span>
            )}
          </>
        ) : isMedicamento ? (
          <>
            <Pill size={20} color="var(--accent-warm)" />
            <span style={{ fontSize: '0.66rem', fontWeight: 700, color: 'var(--accent-warm-ink)', marginTop: '6px', lineHeight: 1.2 }}>
              Farmacia
            </span>
          </>
        ) : (
          <>
            <Clock size={20} color="var(--status-unscheduled)" />
            <span style={{ fontSize: '0.68rem', fontWeight: 700, color: 'var(--status-unscheduled)', marginTop: '6px', lineHeight: 1.2 }}>
              Sin fecha
            </span>
          </>
        )}
      </div>

      {/* Cuerpo principal */}
      <div className="pass-body">
        {/* Fila superior: Paciente + Tipo + Estado */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
            <span style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              fontSize: '0.74rem',
              fontWeight: 700,
              color: 'var(--ink-primary)'
            }}>
              <span style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: patientColor, flexShrink: 0 }} />
              <span>
                {cita.familiar_nombre
                  ? `${cita.familiar_nombre} · ${cita.familiar_parentesco}`
                  : 'Titular'}
              </span>
            </span>

            <span
              className="pill pill-tipo"
              style={isMedicamento ? { backgroundColor: 'var(--accent-warm-soft)', color: 'var(--accent-warm-ink)' } : undefined}
            >
              {isMedicamento && <Pill size={11} />}
              <span>{cita.tipo || 'Consulta'}</span>
            </span>

            {urgency && (
              <span className={`pill ${urgency.pillClass}`}>{urgency.label}</span>
            )}
          </div>

          <span className={`pill ${getStatusClass(cita.estado)}`}>
            {getEstadoLabel(cita.estado, cita.tipo)}
          </span>
        </div>

        {/* Título y especialidad (botón accesible sin anidar el botón de Google Calendar) */}
        <div>
          <h3 style={{ fontSize: '1.02rem', fontWeight: 700, color: 'var(--ink-primary)', lineHeight: 1.25 }}>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onClick(cita);
              }}
              style={{
                background: 'none',
                border: 'none',
                padding: 0,
                font: 'inherit',
                color: 'inherit',
                textAlign: 'left',
                cursor: 'pointer'
              }}
            >
              {cita.titulo}
            </button>
          </h3>
          <p style={{ fontSize: '0.8rem', color: 'var(--ink-muted)', marginTop: '2px' }}>
            {cita.especialidad}
          </p>
        </div>

        {/* Aviso de documentos faltantes en citas próximas */}
        {needsUrgentDocs && (
          <div style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '6px',
            padding: '5px 10px',
            borderRadius: 'var(--radius-xs)',
            backgroundColor: 'var(--accent-warm-soft)',
            color: 'var(--accent-warm-ink)',
            fontSize: '0.75rem',
            fontWeight: 600,
            alignSelf: 'flex-start'
          }}>
            <AlertTriangle size={13} style={{ flexShrink: 0 }} />
            <span>
              {missingDocs === 1 ? 'Falta 1 requisito por alistar' : `Faltan ${missingDocs} requisitos por alistar`}
            </span>
          </div>
        )}

        {/* Médico y lugar */}
        {(cita.doctor || cita.lugar) && (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '12px', fontSize: '0.82rem', color: 'var(--ink-secondary)' }}>
            {cita.doctor && (
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                <Stethoscope size={14} color="var(--brand)" />
                <span>{cita.doctor}</span>
              </span>
            )}
            {cita.lugar && (
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', minWidth: 0 }}>
                <MapPin size={14} color="var(--accent-warm)" style={{ flexShrink: 0 }} />
                <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: '280px' }}>
                  {cita.lugar}
                </span>
              </span>
            )}
          </div>
        )}

        {/* Pie de tarjeta: Checklist + Adjuntos + Calendar */}
        <div style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '10px',
          flexWrap: 'wrap',
          paddingTop: '8px',
          marginTop: '2px',
          borderTop: '1px solid var(--border)'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', fontSize: '0.76rem', color: 'var(--ink-muted)' }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', fontWeight: 600 }}>
              <FileCheck2 size={14} color={progressPct === 100 && totalDocs > 0 ? 'var(--status-completed)' : 'var(--ink-muted)'} />
              <span className="tabular-nums">{completedDocs}/{totalDocs} requisitos</span>
            </span>

            {attachedFiles > 0 && (
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontWeight: 600, color: 'var(--brand-ink)' }}>
                <Paperclip size={13} />
                <span className="tabular-nums">{attachedFiles} {attachedFiles === 1 ? 'archivo' : 'archivos'}</span>
              </span>
            )}
          </div>

          {cita.google_calendar_url && cita.estado === 'Pendiente' && (
            <button
              type="button"
              onClick={handleOpenGoogleCalendar}
              className="btn-ghost"
              style={{ padding: '4px 8px', fontSize: '0.75rem', color: 'var(--brand-ink)' }}
              title="Guardar recordatorio en Google Calendar"
            >
              <CalendarPlus size={14} />
              <span>Google Calendar</span>
            </button>
          )}
        </div>
      </div>
    </article>
  );
});

AppointmentCard.displayName = 'AppointmentCard';
