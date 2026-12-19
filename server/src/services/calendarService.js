const { google } = require('googleapis');

const DEFAULT_TIMEZONE = process.env.DEFAULT_TIMEZONE || 'America/Bogota';

const pad2 = (n) => String(n).padStart(2, '0');

/**
 * Formatea fecha/hora local sin sufijo 'Z' (YYYYMMDDTHHMMSS) y suma 1 hora
 * manejando correctamente cambios de día/mes/año sin desplazar por zona horaria.
 */
const buildLocalCalendarInterval = (fecha, hora, durationMinutes = 60) => {
  if (!fecha || !hora) return null;
  const [yearStr, monthStr, dayStr] = String(fecha).split('-');
  const [hourStr, minuteStr] = String(hora).split(':');

  const year = Number(yearStr);
  const month = Number(monthStr);
  const day = Number(dayStr);
  const hours = Number(hourStr);
  const minutes = Number(minuteStr);

  if ([year, month, day, hours, minutes].some(Number.isNaN)) {
    return null;
  }

  // Usar aritmética UTC únicamente para calcular rollover de calendario sin offset local
  const startWall = new Date(Date.UTC(year, month - 1, day, hours, minutes, 0));
  const endWall = new Date(startWall.getTime() + durationMinutes * 60 * 1000);

  const fmtCompact = (d) =>
    `${d.getUTCFullYear()}${pad2(d.getUTCMonth() + 1)}${pad2(d.getUTCDate())}T${pad2(d.getUTCHours())}${pad2(d.getUTCMinutes())}00`;

  const fmtISO = (d) =>
    `${d.getUTCFullYear()}-${pad2(d.getUTCMonth() + 1)}-${pad2(d.getUTCDate())}T${pad2(d.getUTCHours())}:${pad2(d.getUTCMinutes())}:00`;

  return {
    compactStart: fmtCompact(startWall),
    compactEnd: fmtCompact(endWall),
    isoStart: fmtISO(startWall),
    isoEnd: fmtISO(endWall)
  };
};

const buildEventText = (cita) => {
  const { titulo, especialidad, doctor, notas, familiar_nombre, familiar_parentesco } = cita;

  const patientPrefix = familiar_nombre
    ? `🏥 Cita de ${familiar_nombre}${familiar_parentesco ? ` (${familiar_parentesco})` : ''}`
    : '🏥 Cita Médica';

  const summary = `${patientPrefix}: ${titulo} (${especialidad})`;

  const lines = [];
  if (familiar_nombre) {
    lines.push(`Paciente: ${familiar_nombre}${familiar_parentesco ? ` (${familiar_parentesco})` : ''}`);
  }
  lines.push(`Especialista: Dr. ${doctor}`);
  lines.push(`Notas: ${notas || 'Sin notas adicionales.'}`);
  lines.push('');
  lines.push('Agendado vía MediSync');

  return { summary, description: lines.join('\n') };
};

/**
 * Genera un enlace de 1 Clic para agregar la cita médica directamente a Google Calendar
 * respetando la hora local de la cita (sin desfase UTC) e incluyendo el familiar asignado.
 */
const generateGoogleCalendarUrl = (cita, timeZone = DEFAULT_TIMEZONE) => {
  const interval = buildLocalCalendarInterval(cita.fecha, cita.hora, 60);
  if (!interval) return null;

  const { summary, description } = buildEventText(cita);
  const datesParam = `${interval.compactStart}/${interval.compactEnd}`;

  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: summary,
    dates: datesParam,
    ctz: timeZone,
    details: description,
    location: cita.lugar || ''
  });

  return `https://calendar.google.com/calendar/render?${params.toString()}`;
};

/**
 * Sincronización directa vía Google Calendar API (Servicio en Servidor)
 * Inserta el evento directamente en el calendario del usuario si se cuenta con Access Token.
 */
const syncToGoogleCalendarAPI = async (cita, accessToken, timeZone = DEFAULT_TIMEZONE) => {
  if (!accessToken) return null;

  try {
    const interval = buildLocalCalendarInterval(cita.fecha, cita.hora, 60);
    if (!interval) return null;

    const auth = new google.auth.OAuth2();
    auth.setCredentials({ access_token: accessToken });

    const calendar = google.calendar({ version: 'v3', auth });
    const { summary, description } = buildEventText(cita);

    const event = {
      summary,
      location: cita.lugar,
      description,
      start: { dateTime: interval.isoStart, timeZone },
      end: { dateTime: interval.isoEnd, timeZone },
      reminders: {
        useDefault: false,
        overrides: [
          { method: 'popup', minutes: 24 * 60 },
          { method: 'popup', minutes: 60 }
        ]
      }
    };

    const res = await calendar.events.insert({
      calendarId: 'primary',
      resource: event
    });

    return res.data.id;
  } catch (err) {
    console.error('[GOOGLE CALENDAR API ERROR]:', err.message);
    return null;
  }
};

module.exports = {
  generateGoogleCalendarUrl,
  syncToGoogleCalendarAPI
};
