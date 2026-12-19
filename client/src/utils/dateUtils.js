const MONTHS_SHORT = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
const MONTHS_LONG = [
  'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
  'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'
];

export const EDITORIAL_FAMILY_COLORS = [
  { hex: '#A95427', label: 'Terracota' },
  { hex: '#3E6389', label: 'Azul pizarra' },
  { hex: '#7B4E73', label: 'Ciruela' },
  { hex: '#2A7B7B', label: 'Petróleo' },
  { hex: '#916618', label: 'Ocre' },
  { hex: '#5D7052', label: 'Oliva' }
];

export const getLocalTodayYmd = () => {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

export const parseLocalDate = (fecha) => {
  if (!fecha) return null;
  const parts = String(fecha).split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return null;
  return new Date(parts[0], parts[1] - 1, parts[2]);
};

export const formatDateParts = (fecha) => {
  const dt = parseLocalDate(fecha);
  if (!dt) return null;
  return {
    day: String(dt.getDate()).padStart(2, '0'),
    monthShort: MONTHS_SHORT[dt.getMonth()],
    monthLong: MONTHS_LONG[dt.getMonth()],
    year: String(dt.getFullYear()),
    full: `${dt.getDate()} ${MONTHS_SHORT[dt.getMonth()].toLowerCase()} ${dt.getFullYear()}`
  };
};

export const formatHourShort = (hora) => {
  if (!hora) return '';
  const [hStr, mStr] = String(hora).split(':');
  const h = Number(hStr);
  const m = Number(mStr);
  if (Number.isNaN(h) || Number.isNaN(m)) return hora;
  const suffix = h >= 12 ? 'p.m.' : 'a.m.';
  const h12 = h % 12 || 12;
  return `${h12}:${String(m).padStart(2, '0')} ${suffix}`;
};

export const getAppointmentUrgency = (cita) => {
  if (!cita || cita.estado !== 'Pendiente' || !cita.fecha) return null;

  const citaDay = parseLocalDate(cita.fecha);
  if (!citaDay) return null;

  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const msPerDay = 24 * 60 * 60 * 1000;
  const daysDiff = Math.round((citaDay.getTime() - todayStart.getTime()) / msPerDay);

  if (daysDiff < 0) {
    return {
      type: 'overdue',
      label: daysDiff === -1 ? 'Ayer' : `Hace ${Math.abs(daysDiff)} días`,
      pillClass: 'pill-tipo',
      daysDiff
    };
  }

  if (daysDiff === 0) {
    return {
      type: 'today',
      label: 'Hoy',
      pillClass: 'pill-urgency-today',
      daysDiff: 0
    };
  }

  if (daysDiff === 1) {
    return {
      type: 'tomorrow',
      label: 'Mañana',
      pillClass: 'pill-urgency-today',
      daysDiff: 1
    };
  }

  if (daysDiff <= 7) {
    return {
      type: 'soon',
      label: `En ${daysDiff} días`,
      pillClass: 'pill-urgency-soon',
      daysDiff
    };
  }

  return null;
};
