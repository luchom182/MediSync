import React, { useState, useMemo } from 'react';
import { ChevronLeft, ChevronRight, Plus, Calendar } from 'lucide-react';
import { AppointmentCard } from './AppointmentCard';
import { formatDateParts } from '../utils/dateUtils';

const WEEKDAYS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];
const MONTH_NAMES = [
  'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
  'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'
];

const toYmd = (date) => {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

export const CalendarView = React.memo(({ citas, onSelectCita, onCreateForDate }) => {
  const today = new Date();
  const todayKey = toYmd(today);

  const [cursor, setCursor] = useState(() => new Date(today.getFullYear(), today.getMonth(), 1));
  const [selectedDate, setSelectedDate] = useState(todayKey);
  const selectedDateFormatted = useMemo(() => formatDateParts(selectedDate)?.full || selectedDate, [selectedDate]);

  // Agrupar citas por fecha YYYY-MM-DD
  const citasByDate = useMemo(() => {
    const map = {};
    for (const c of citas) {
      if (!c.fecha) continue;
      if (!map[c.fecha]) map[c.fecha] = [];
      map[c.fecha].push(c);
    }
    return map;
  }, [citas]);

  const calendarDays = useMemo(() => {
    const year = cursor.getFullYear();
    const month = cursor.getMonth();
    const firstDay = new Date(year, month, 1);
    // Lunes = 0 ... Domingo = 6
    const startOffset = (firstDay.getDay() + 6) % 7;
    const startDate = new Date(year, month, 1 - startOffset);

    const days = [];
    for (let i = 0; i < 42; i += 1) {
      const d = new Date(startDate.getFullYear(), startDate.getMonth(), startDate.getDate() + i);
      days.push({
        date: d,
        key: toYmd(d),
        inMonth: d.getMonth() === month
      });
    }
    return days;
  }, [cursor]);

  const selectedDayCitas = citasByDate[selectedDate] || [];

  const goPrevMonth = () => setCursor((prev) => new Date(prev.getFullYear(), prev.getMonth() - 1, 1));
  const goNextMonth = () => setCursor((prev) => new Date(prev.getFullYear(), prev.getMonth() + 1, 1));
  const goToday = () => {
    const now = new Date();
    setCursor(new Date(now.getFullYear(), now.getMonth(), 1));
    setSelectedDate(toYmd(now));
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Calendario</h1>
          <p className="page-subtitle">Visualiza por día las citas y exámenes de toda tu familia.</p>
        </div>

        <button type="button" onClick={goToday} className="btn-secondary">
          Ir a hoy
        </button>
      </div>

      <div className="surface-card" style={{ padding: '18px', marginBottom: '20px' }}>
        {/* Encabezado mes */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '14px' }}>
          <button type="button" onClick={goPrevMonth} className="btn-ghost" aria-label="Mes anterior" style={{ minWidth: '40px', minHeight: '40px' }}>
            <ChevronLeft size={18} />
          </button>

          <h2 className="font-serif" style={{ fontSize: '1.2rem', fontWeight: 600, color: 'var(--ink-primary)' }}>
            {MONTH_NAMES[cursor.getMonth()]} {cursor.getFullYear()}
          </h2>

          <button type="button" onClick={goNextMonth} className="btn-ghost" aria-label="Mes siguiente" style={{ minWidth: '40px', minHeight: '40px' }}>
            <ChevronRight size={18} />
          </button>
        </div>

        {/* Días de la semana */}
        <div className="cal-grid" style={{ marginBottom: '4px' }}>
          {WEEKDAYS.map((wd) => (
            <div key={wd} className="cal-weekday">{wd}</div>
          ))}
        </div>

        {/* Celdas del mes */}
        <div className="cal-grid">
          {calendarDays.map((cell) => {
            const dayCitas = citasByDate[cell.key] || [];
            const isToday = cell.key === todayKey;
            const isSelected = cell.key === selectedDate;
            return (
              <button
                key={cell.key}
                type="button"
                onClick={() => setSelectedDate(cell.key)}
                aria-label={`${cell.date.getDate()} de ${MONTH_NAMES[cell.date.getMonth()]} de ${cell.date.getFullYear()}${dayCitas.length > 0 ? `, ${dayCitas.length} ${dayCitas.length === 1 ? 'registro' : 'registros'}` : ''}`}
                aria-pressed={isSelected}
                className={`cal-cell ${!cell.inMonth ? 'is-outside' : ''} ${isToday ? 'is-today' : ''} ${isSelected ? 'is-selected' : ''}`}
              >
                <span>{cell.date.getDate()}</span>
                {dayCitas.length > 0 && (
                  <div style={{ display: 'flex', gap: '3px', flexWrap: 'wrap', justifyContent: 'center', alignItems: 'center', maxWidth: '38px' }}>
                    {dayCitas.slice(0, 3).map((c) => (
                      <span
                        key={c.id}
                        style={{
                          width: '6px',
                          height: '6px',
                          borderRadius: '50%',
                          backgroundColor: isSelected ? '#F7F5F0' : (c.familiar_color || 'var(--brand)')
                        }}
                      />
                    ))}
                    {dayCitas.length > 3 && (
                      <span style={{ fontSize: '0.6rem', fontWeight: 700, lineHeight: 1, color: isSelected ? '#F7F5F0' : 'var(--ink-muted)' }}>
                        +{dayCitas.length - 3}
                      </span>
                    )}
                  </div>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Lista del día seleccionado */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px', gap: '10px', flexWrap: 'wrap' }}>
        <h3 className="font-serif" style={{ fontSize: '1.1rem', fontWeight: 600, color: 'var(--ink-primary)' }}>
          Citas del {selectedDateFormatted}
        </h3>
        <button
          type="button"
          onClick={() => onCreateForDate(selectedDate)}
          className="btn-secondary"
          style={{ padding: '7px 12px', fontSize: '0.8rem' }}
        >
          <Plus size={15} />
          <span>Agendar en este día</span>
        </button>
      </div>

      {selectedDayCitas.length > 0 ? (
        <div className="cards-grid">
          {selectedDayCitas.map((cita) => (
            <AppointmentCard key={cita.id} cita={cita} onClick={onSelectCita} />
          ))}
        </div>
      ) : (
        <div className="surface-card" style={{ padding: '28px 20px', textAlign: 'center' }}>
          <Calendar size={26} color="var(--ink-muted)" style={{ marginBottom: '8px' }} />
          <p style={{ fontSize: '0.88rem', color: 'var(--ink-muted)' }}>
            No hay citas registradas para esta fecha.
          </p>
        </div>
      )}
    </div>
  );
});

CalendarView.displayName = 'CalendarView';
