/**
 * Calcula la proximidad de una cita médica en horario local sin desfase UTC.
 * Retorna null si la cita ya está Completada o Cancelada.
 */
export const getAppointmentUrgency = (cita) => {
  if (!cita || cita.estado !== 'Pendiente' || !cita.fecha) return null;

  const parts = String(cita.fecha).split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return null;

  const [year, month, day] = parts;
  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const citaDay = new Date(year, month - 1, day);

  const msPerDay = 24 * 60 * 60 * 1000;
  const daysDiff = Math.round((citaDay.getTime() - todayStart.getTime()) / msPerDay);

  if (daysDiff < 0) {
    return {
      type: 'overdue',
      label: daysDiff === -1 ? 'Ayer (Vencida)' : `Hace ${Math.abs(daysDiff)} días`,
      className: 'urgency-overdue',
      daysDiff
    };
  }

  if (daysDiff === 0) {
    return {
      type: 'today',
      label: 'Hoy',
      className: 'urgency-today',
      daysDiff: 0
    };
  }

  if (daysDiff === 1) {
    return {
      type: 'tomorrow',
      label: 'Mañana',
      className: 'urgency-tomorrow',
      daysDiff: 1
    };
  }

  if (daysDiff <= 7) {
    return {
      type: 'soon',
      label: `En ${daysDiff} días`,
      className: 'urgency-soon',
      daysDiff
    };
  }

  return null;
};
