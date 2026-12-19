import React, { useState, useEffect, useRef } from 'react';
import { X, Plus } from 'lucide-react';
import { api } from '../services/api';
import { useToast } from '../context/ToastContext';
import { getLocalTodayYmd } from '../utils/dateUtils';
import { TIPOS, ESPECIALIDADES } from '../utils/constants';
import { useModalA11y } from '../hooks/useModalA11y';

export const CreateAppointmentModal = ({
  isOpen,
  initialDate = '',
  familiares = [],
  onClose,
  onSuccess,
  onOpenFamilyManager
}) => {
  const { showToast } = useToast();
  const todayStr = getLocalTodayYmd();

  const [formData, setFormData] = useState({
    familiar_id: '',
    tipo: 'Consulta',
    estado: 'Pendiente',
    titulo: '',
    especialidad: 'Medicina General',
    doctor: '',
    fecha: initialDate || todayStr,
    hora: '09:00',
    lugar: '',
    notas: ''
  });

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (isOpen) {
      setError(null);
      if (initialDate) {
        setFormData((prev) => ({ ...prev, fecha: initialDate, estado: 'Pendiente' }));
      }
    }
  }, [isOpen, initialDate]);

  const dialogRef = useRef(null);
  useModalA11y(isOpen, onClose, dialogRef);

  if (!isOpen) return null;

  const isPorAgendar = formData.estado === 'Por agendar';
  const isMedicamento = formData.tipo === 'Medicamento';
  const isOptionalSchedule = isPorAgendar || isMedicamento;

  const handleChange = (e) => {
    const { name, value } = e.target;
    if (name === 'tipo') {
      setFormData((prev) => {
        const switchingToMed = value === 'Medicamento';
        const leavingMed = prev.tipo === 'Medicamento' && value !== 'Medicamento';
        return {
          ...prev,
          tipo: value,
          especialidad: switchingToMed && prev.especialidad === 'Medicina General'
            ? 'Farmacia / Medicación'
            : leavingMed && prev.especialidad === 'Farmacia / Medicación'
              ? 'Medicina General'
              : prev.especialidad,
          fecha: switchingToMed
            ? ''
            : leavingMed && prev.estado === 'Pendiente'
              ? (prev.fecha || initialDate || todayStr)
              : prev.fecha,
          hora: switchingToMed
            ? ''
            : leavingMed && prev.estado === 'Pendiente'
              ? (prev.hora || '09:00')
              : prev.hora
        };
      });
      return;
    }
    setFormData({ ...formData, [name]: value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const payload = {
        ...formData,
        familiar_id: formData.familiar_id ? parseInt(formData.familiar_id, 10) : null,
        fecha: isOptionalSchedule ? (formData.fecha || '') : formData.fecha,
        hora: isOptionalSchedule ? (formData.hora || '') : formData.hora
      };

      const res = await api.post('/citas', payload);
      if (res.success) {
        showToast(
          isMedicamento
            ? 'Medicamento registrado para seguimiento de entrega.'
            : isPorAgendar
              ? 'Orden guardada en "Por agendar".'
              : 'Cita agendada con lista de requisitos.',
          'success'
        );
        onSuccess(res.cita);
        onClose();
        setFormData({
          familiar_id: '',
          tipo: 'Consulta',
          estado: 'Pendiente',
          titulo: '',
          especialidad: 'Medicina General',
          doctor: '',
          fecha: todayStr,
          hora: '09:00',
          lugar: '',
          notas: ''
        });
      }
    } catch (err) {
      setError(err.message || 'Error al guardar el registro.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div
        ref={dialogRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="create-modal-title"
        className="modal-content"
        onClick={(e) => e.stopPropagation()}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
          <h2 id="create-modal-title" className="font-serif" style={{ fontSize: '1.3rem', fontWeight: 600, color: 'var(--ink-primary)' }}>
            Nuevo registro médico
          </h2>
          <button type="button" onClick={onClose} className="btn-ghost" style={{ minWidth: '40px', minHeight: '40px', padding: '8px' }} aria-label="Cerrar">
            <X size={19} />
          </button>
        </div>

        {error && (
          <div role="alert" style={{ padding: '10px 13px', backgroundColor: 'var(--status-cancelled-bg)', color: 'var(--status-cancelled)', borderRadius: 'var(--radius-sm)', fontSize: '0.84rem', fontWeight: 600, marginBottom: '14px' }}>
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          {/* Tipo y Especialidad primero para adaptar el formulario */}
          <div className="form-row-2">
            <div>
              <label htmlFor="create-tipo" className="field-label">Tipo</label>
              <select id="create-tipo" name="tipo" value={formData.tipo} onChange={handleChange} className="input-field">
                {TIPOS.map((t) => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="create-especialidad" className="field-label">Especialidad / Área</label>
              <select id="create-especialidad" name="especialidad" value={formData.especialidad} onChange={handleChange} className="input-field">
                {ESPECIALIDADES.map((esp) => (
                  <option key={esp} value={esp}>{esp}</option>
                ))}
              </select>
            </div>
          </div>

          {/* Estado rápido: Programada vs Por agendar */}
          <div style={{
            display: 'grid',
            gridTemplateColumns: '1fr 1fr',
            backgroundColor: 'var(--bg-subtle)',
            padding: '4px',
            borderRadius: 'var(--radius-sm)'
          }}>
            <button
              type="button"
              aria-pressed={!isPorAgendar}
              onClick={() => setFormData({
                ...formData,
                estado: 'Pendiente',
                fecha: isMedicamento ? formData.fecha : (formData.fecha || todayStr),
                hora: isMedicamento ? formData.hora : (formData.hora || '09:00')
              })}
              style={{
                padding: '8px',
                fontSize: '0.82rem',
                fontWeight: 600,
                border: 'none',
                borderRadius: '7px',
                cursor: 'pointer',
                backgroundColor: !isPorAgendar ? 'var(--bg-surface)' : 'transparent',
                color: !isPorAgendar ? 'var(--ink-primary)' : 'var(--ink-muted)',
                boxShadow: !isPorAgendar ? 'var(--shadow-xs)' : 'none'
              }}
            >
              {isMedicamento ? 'Pendiente de entrega' : 'Con fecha asignada'}
            </button>
            <button
              type="button"
              aria-pressed={isPorAgendar}
              onClick={() => setFormData({ ...formData, estado: 'Por agendar', fecha: '', hora: '' })}
              style={{
                padding: '8px',
                fontSize: '0.82rem',
                fontWeight: 600,
                border: 'none',
                borderRadius: '7px',
                cursor: 'pointer',
                backgroundColor: isPorAgendar ? 'var(--bg-surface)' : 'transparent',
                color: isPorAgendar ? 'var(--status-unscheduled)' : 'var(--ink-muted)',
                boxShadow: isPorAgendar ? 'var(--shadow-xs)' : 'none'
              }}
            >
              {isMedicamento ? 'Por reclamar (sin fecha)' : 'Por agendar (sin fecha aún)'}
            </button>
          </div>

          {/* Selector de Paciente */}
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '5px' }}>
              <label htmlFor="create-familiar" className="field-label" style={{ marginBottom: 0 }}>Paciente</label>
              <button
                type="button"
                onClick={() => { onClose(); onOpenFamilyManager(); }}
                className="btn-ghost"
                style={{ padding: '2px 6px', fontSize: '0.76rem', color: 'var(--brand-ink)' }}
              >
                <Plus size={13} />
                <span>Gestionar familiares</span>
              </button>
            </div>
            <select id="create-familiar" name="familiar_id" value={formData.familiar_id} onChange={handleChange} className="input-field">
              <option value="">Para mí (Titular de la cuenta)</option>
              {familiares.map((fam) => (
                <option key={fam.id} value={fam.id}>
                  {fam.nombre} ({fam.parentesco})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="create-titulo" className="field-label">{isMedicamento ? 'Nombre del medicamento *' : 'Título o motivo *'}</label>
            <input
              id="create-titulo"
              type="text"
              name="titulo"
              placeholder={isMedicamento ? 'Ej: Furoato de Fluticasona spray nasal' : 'Ej: Control Neurocirugía nivel 3 o Radiografía de columna'}
              value={formData.titulo}
              onChange={handleChange}
              required
              className="input-field"
            />
          </div>

          {!isPorAgendar && (
            <div className="form-row-2">
              <div>
                <label htmlFor="create-fecha" className="field-label">Fecha {isMedicamento ? '(opcional)' : '*'}</label>
                <input
                  id="create-fecha"
                  type="date"
                  name="fecha"
                  value={formData.fecha}
                  onChange={handleChange}
                  required={!isOptionalSchedule}
                  className="input-field tabular-nums"
                />
              </div>
              <div>
                <label htmlFor="create-hora" className="field-label">Hora {isMedicamento ? '(opcional)' : '*'}</label>
                <input
                  id="create-hora"
                  type="time"
                  name="hora"
                  value={formData.hora}
                  onChange={handleChange}
                  required={!isOptionalSchedule}
                  className="input-field tabular-nums"
                />
              </div>
            </div>
          )}

          <div className="form-row-2">
            <div>
              <label htmlFor="create-doctor" className="field-label">
                {isMedicamento ? 'Médico que formula (opcional)' : `Médico / Especialista ${isPorAgendar ? '(opcional)' : ''}`}
              </label>
              <input
                id="create-doctor"
                type="text"
                name="doctor"
                placeholder="Ej: Dr. Carlos Mendoza"
                value={formData.doctor}
                onChange={handleChange}
                className="input-field"
              />
            </div>
            <div>
              <label htmlFor="create-lugar" className="field-label">
                {isMedicamento ? 'Farmacia / Dispensario (opcional)' : `Lugar / Clínica ${isPorAgendar ? '(opcional)' : '*'}`}
              </label>
              <input
                id="create-lugar"
                type="text"
                name="lugar"
                placeholder={isMedicamento ? 'Ej: Helpharma, Cruz Verde...' : 'Ej: Clínica de Occidente'}
                value={formData.lugar}
                onChange={handleChange}
                required={!isOptionalSchedule}
                className="input-field"
              />
            </div>
          </div>

          <div>
            <label htmlFor="create-notas" className="field-label">Indicaciones, remisiones o notas (opcional)</label>
            <textarea
              id="create-notas"
              name="notas"
              rows={2}
              placeholder="Ej: Pedir cita para enero, ir en ayunas, llevar orden impresa..."
              value={formData.notas}
              onChange={handleChange}
              className="input-field"
            />
          </div>

          <div style={{ display: 'flex', gap: '10px', marginTop: '6px' }}>
            <button type="button" onClick={onClose} className="btn-secondary" style={{ flex: 1 }}>
              Cancelar
            </button>
            <button type="submit" disabled={loading} className="btn-primary" style={{ flex: 1 }}>
              {loading ? 'Guardando...' : isMedicamento ? 'Guardar medicamento' : isPorAgendar ? 'Guardar por agendar' : 'Agendar cita'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
