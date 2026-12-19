import React, { useState, useEffect } from 'react';
import { X, Plus } from 'lucide-react';
import { api } from '../services/api';
import { useToast } from '../context/ToastContext';

const TIPOS = ['Consulta', 'Examen', 'Control', 'Procedimiento'];
const ESPECIALIDADES = [
  'Medicina General',
  'Neurocirugía',
  'Otorrinolaringología',
  'Neumología',
  'Cardiología',
  'Ginecología',
  'Alergología',
  'Medicina del Dolor',
  'Odontología',
  'Dermatología',
  'Oftalmología',
  'Pediatría',
  'Imágenes Diagnósticas',
  'Laboratorio',
  'Otra'
];

export const CreateAppointmentModal = ({
  isOpen,
  initialDate = '',
  onClose,
  onSuccess,
  onOpenFamilyManager
}) => {
  const { showToast } = useToast();
  const todayStr = new Date().toISOString().split('T')[0];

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

  const [familiares, setFamiliares] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (isOpen) {
      setError(null);
      if (initialDate) {
        setFormData((prev) => ({ ...prev, fecha: initialDate, estado: 'Pendiente' }));
      }
      api.get('/familiares').then((res) => {
        if (res.success && res.familiares) {
          setFamiliares(res.familiares);
        }
      }).catch(() => {});
    }
  }, [isOpen, initialDate]);

  if (!isOpen) return null;

  const isPorAgendar = formData.estado === 'Por agendar';

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const payload = {
        ...formData,
        familiar_id: formData.familiar_id ? parseInt(formData.familiar_id, 10) : null,
        fecha: isPorAgendar ? (formData.fecha || '') : formData.fecha,
        hora: isPorAgendar ? (formData.hora || '') : formData.hora
      };

      const res = await api.post('/citas', payload);
      if (res.success) {
        showToast(
          isPorAgendar ? 'Orden guardada en "Por agendar".' : 'Cita agendada con lista de requisitos.',
          'success'
        );
        onSuccess();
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
      <div className="modal-content" onClick={(e) => e.stopPropagation()}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
          <h2 className="font-serif" style={{ fontSize: '1.3rem', fontWeight: 600, color: 'var(--ink-primary)' }}>
            Nuevo registro médico
          </h2>
          <button type="button" onClick={onClose} className="btn-ghost" style={{ padding: '6px' }}>
            <X size={19} />
          </button>
        </div>

        {error && (
          <div style={{ padding: '10px 13px', backgroundColor: 'var(--status-cancelled-bg)', color: 'var(--status-cancelled)', borderRadius: 'var(--radius-sm)', fontSize: '0.84rem', fontWeight: 600, marginBottom: '14px' }}>
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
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
              onClick={() => setFormData({ ...formData, estado: 'Pendiente', fecha: formData.fecha || todayStr, hora: formData.hora || '09:00' })}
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
              Con fecha asignada
            </button>
            <button
              type="button"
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
              Por agendar (sin fecha aún)
            </button>
          </div>

          {/* Selector de Paciente */}
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '5px' }}>
              <label className="field-label" style={{ marginBottom: 0 }}>Paciente</label>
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
            <select name="familiar_id" value={formData.familiar_id} onChange={handleChange} className="input-field">
              <option value="">Para mí (Titular de la cuenta)</option>
              {familiares.map((fam) => (
                <option key={fam.id} value={fam.id}>
                  {fam.nombre} ({fam.parentesco})
                </option>
              ))}
            </select>
          </div>

          {/* Tipo y Especialidad */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.3fr', gap: '10px' }}>
            <div>
              <label className="field-label">Tipo</label>
              <select name="tipo" value={formData.tipo} onChange={handleChange} className="input-field">
                {TIPOS.map((t) => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="field-label">Especialidad / Área</label>
              <select name="especialidad" value={formData.especialidad} onChange={handleChange} className="input-field">
                {ESPECIALIDADES.map((esp) => (
                  <option key={esp} value={esp}>{esp}</option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="field-label">Título o motivo *</label>
            <input
              type="text"
              name="titulo"
              placeholder="Ej: Control Neurocirugía nivel 3 o Radiografía de columna"
              value={formData.titulo}
              onChange={handleChange}
              required
              className="input-field"
            />
          </div>

          {!isPorAgendar && (
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
              <div>
                <label className="field-label">Fecha *</label>
                <input
                  type="date"
                  name="fecha"
                  value={formData.fecha}
                  onChange={handleChange}
                  required={!isPorAgendar}
                  className="input-field tabular-nums"
                />
              </div>
              <div>
                <label className="field-label">Hora *</label>
                <input
                  type="time"
                  name="hora"
                  value={formData.hora}
                  onChange={handleChange}
                  required={!isPorAgendar}
                  className="input-field tabular-nums"
                />
              </div>
            </div>
          )}

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
            <div>
              <label className="field-label">Médico / Especialista {isPorAgendar ? '(opcional)' : ''}</label>
              <input
                type="text"
                name="doctor"
                placeholder="Ej: Dr. Carlos Mendoza"
                value={formData.doctor}
                onChange={handleChange}
                className="input-field"
              />
            </div>
            <div>
              <label className="field-label">Lugar / Clínica {isPorAgendar ? '(opcional)' : '*'}</label>
              <input
                type="text"
                name="lugar"
                placeholder="Ej: Clínica de Occidente"
                value={formData.lugar}
                onChange={handleChange}
                required={!isPorAgendar}
                className="input-field"
              />
            </div>
          </div>

          <div>
            <label className="field-label">Indicaciones, remisiones o notas (opcional)</label>
            <textarea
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
              {loading ? 'Guardando...' : isPorAgendar ? 'Guardar por agendar' : 'Agendar cita'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
