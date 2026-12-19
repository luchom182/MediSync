import React, { useState, useEffect } from 'react';
import { X, Calendar, Clock, MapPin, User, Trash2, CalendarPlus, Pencil, Save } from 'lucide-react';
import { DocumentChecklist } from './DocumentChecklist';
import { api } from '../services/api';
import { useToast } from '../context/ToastContext';

const ESPECIALIDADES = [
  'Medicina General',
  'Cardiología',
  'Dermatología',
  'Odontología',
  'Oftalmología',
  'Pediatría',
  'Traumatología',
  'Otra'
];

export const AppointmentDetailModal = ({ citaId, isOpen, onClose, onUpdate }) => {
  const { showToast, confirm } = useToast();
  const [citaDetail, setCitaDetail] = useState(null);
  const [familiares, setFamiliares] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [isEditing, setIsEditing] = useState(false);
  const [savingEdit, setSavingEdit] = useState(false);
  const [editForm, setEditForm] = useState({
    familiar_id: '',
    titulo: '',
    especialidad: 'Medicina General',
    doctor: '',
    fecha: '',
    hora: '',
    lugar: '',
    notas: ''
  });

  const fetchDetail = async () => {
    if (!citaId) return;
    setLoading(true);
    setError(null);
    try {
      const [citaRes, famRes] = await Promise.all([
        api.get(`/citas/${citaId}`),
        api.get('/familiares').catch(() => ({ success: false, familiares: [] }))
      ]);

      if (citaRes.success && citaRes.cita) {
        setCitaDetail(citaRes.cita);
        setEditForm({
          familiar_id: citaRes.cita.familiar_id ? String(citaRes.cita.familiar_id) : '',
          titulo: citaRes.cita.titulo || '',
          especialidad: citaRes.cita.especialidad || 'Medicina General',
          doctor: citaRes.cita.doctor || '',
          fecha: citaRes.cita.fecha || '',
          hora: (citaRes.cita.hora || '').slice(0, 5),
          lugar: citaRes.cita.lugar || '',
          notas: citaRes.cita.notas || ''
        });
      }
      if (famRes.success && famRes.familiares) {
        setFamiliares(famRes.familiares);
      }
    } catch (err) {
      setError(err.message || 'Error al cargar detalle de la cita.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen && citaId) {
      setIsEditing(false);
      fetchDetail();
    }
  }, [isOpen, citaId]);

  if (!isOpen) return null;

  const handleStatusChange = async (newEstado) => {
    try {
      await api.put(`/citas/${citaId}`, { estado: newEstado });
      showToast(`Estado actualizado a ${newEstado}.`, 'success');
      fetchDetail();
      onUpdate();
    } catch (err) {
      showToast(err.message || 'Error al cambiar estado.', 'error');
    }
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    setSavingEdit(true);
    try {
      const payload = {
        ...editForm,
        familiar_id: editForm.familiar_id ? parseInt(editForm.familiar_id, 10) : null
      };
      const res = await api.put(`/citas/${citaId}`, payload);
      if (res.success) {
        setCitaDetail(res.cita);
        setIsEditing(false);
        showToast('Cita actualizada correctamente.', 'success');
        onUpdate();
      }
    } catch (err) {
      showToast(err.message || 'Error al actualizar la cita.', 'error');
    } finally {
      setSavingEdit(false);
    }
  };

  const handleDeleteCita = async () => {
    const ok = await confirm({
      title: 'Eliminar cita médica',
      message: '¿Estás seguro de eliminar esta cita y todos sus documentos del checklist? Esta acción no se puede deshacer.',
      confirmText: 'Sí, eliminar'
    });
    if (!ok) return;

    try {
      await api.delete(`/citas/${citaId}`);
      showToast('Cita eliminada.', 'info');
      onUpdate();
      onClose();
    } catch (err) {
      showToast(err.message || 'Error al eliminar cita.', 'error');
    }
  };

  const handleOpenGoogleCalendar = () => {
    if (citaDetail && citaDetail.google_calendar_url) {
      window.open(citaDetail.google_calendar_url, '_blank', 'noopener,noreferrer');
    }
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content" onClick={(e) => e.stopPropagation()}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px' }}>
          <span style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--secondary)', textTransform: 'uppercase' }}>
            {isEditing ? 'Editar Cita Médica' : (citaDetail?.especialidad || 'Detalle de Cita')}
          </span>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            {citaDetail && !isEditing && (
              <button
                type="button"
                onClick={() => setIsEditing(true)}
                className="btn-secondary"
                style={{ padding: '5px 10px', fontSize: '0.78rem' }}
                title="Editar cita"
              >
                <Pencil size={14} />
                <span>Editar</span>
              </button>
            )}
            <button onClick={onClose} style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer' }}>
              <X size={20} />
            </button>
          </div>
        </div>

        {loading ? (
          <div style={{ padding: '30px', textAlign: 'center' }}>
            <div className="skeleton" style={{ height: '24px', marginBottom: '12px' }} />
            <div className="skeleton" style={{ height: '16px', width: '60%', margin: '0 auto 12px' }} />
            <div className="skeleton" style={{ height: '80px' }} />
          </div>
        ) : error ? (
          <div style={{ color: '#f87171', padding: '16px', textAlign: 'center' }}>{error}</div>
        ) : citaDetail && isEditing ? (
          <form onSubmit={handleSaveEdit} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <div>
              <label style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--secondary)', display: 'block', marginBottom: '4px' }}>
                Paciente asignado
              </label>
              <select
                value={editForm.familiar_id}
                onChange={(e) => setEditForm({ ...editForm, familiar_id: e.target.value })}
                className="input-field"
              >
                <option value="">👤 Para mí (Titular de la cuenta)</option>
                {familiares.map((fam) => (
                  <option key={fam.id} value={fam.id}>
                    👥 {fam.nombre} ({fam.parentesco})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label style={{ fontSize: '0.78rem', fontWeight: 600, color: 'var(--text-muted)', display: 'block', marginBottom: '4px' }}>
                Título / Motivo
              </label>
              <input
                type="text"
                value={editForm.titulo}
                onChange={(e) => setEditForm({ ...editForm, titulo: e.target.value })}
                required
                className="input-field"
              />
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
              <div>
                <label style={{ fontSize: '0.78rem', fontWeight: 600, color: 'var(--text-muted)', display: 'block', marginBottom: '4px' }}>
                  Especialidad
                </label>
                <select
                  value={editForm.especialidad}
                  onChange={(e) => setEditForm({ ...editForm, especialidad: e.target.value })}
                  className="input-field"
                >
                  {ESPECIALIDADES.map((esp) => (
                    <option key={esp} value={esp}>{esp}</option>
                  ))}
                  {!ESPECIALIDADES.includes(editForm.especialidad) && (
                    <option value={editForm.especialidad}>{editForm.especialidad}</option>
                  )}
                </select>
              </div>
              <div>
                <label style={{ fontSize: '0.78rem', fontWeight: 600, color: 'var(--text-muted)', display: 'block', marginBottom: '4px' }}>
                  Médico / Especialista
                </label>
                <input
                  type="text"
                  value={editForm.doctor}
                  onChange={(e) => setEditForm({ ...editForm, doctor: e.target.value })}
                  required
                  className="input-field"
                />
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
              <div>
                <label style={{ fontSize: '0.78rem', fontWeight: 600, color: 'var(--text-muted)', display: 'block', marginBottom: '4px' }}>
                  Fecha
                </label>
                <input
                  type="date"
                  value={editForm.fecha}
                  onChange={(e) => setEditForm({ ...editForm, fecha: e.target.value })}
                  required
                  className="input-field"
                />
              </div>
              <div>
                <label style={{ fontSize: '0.78rem', fontWeight: 600, color: 'var(--text-muted)', display: 'block', marginBottom: '4px' }}>
                  Hora
                </label>
                <input
                  type="time"
                  value={editForm.hora}
                  onChange={(e) => setEditForm({ ...editForm, hora: e.target.value })}
                  required
                  className="input-field"
                />
              </div>
            </div>

            <div>
              <label style={{ fontSize: '0.78rem', fontWeight: 600, color: 'var(--text-muted)', display: 'block', marginBottom: '4px' }}>
                Lugar / Clínica
              </label>
              <input
                type="text"
                value={editForm.lugar}
                onChange={(e) => setEditForm({ ...editForm, lugar: e.target.value })}
                required
                className="input-field"
              />
            </div>

            <div>
              <label style={{ fontSize: '0.78rem', fontWeight: 600, color: 'var(--text-muted)', display: 'block', marginBottom: '4px' }}>
                Notas adicionales
              </label>
              <textarea
                rows={2}
                value={editForm.notas}
                onChange={(e) => setEditForm({ ...editForm, notas: e.target.value })}
                className="input-field"
              />
            </div>

            <div style={{ display: 'flex', gap: '10px', marginTop: '6px' }}>
              <button type="button" onClick={() => setIsEditing(false)} className="btn-secondary" style={{ flex: 1, justifyContent: 'center' }}>
                Cancelar
              </button>
              <button type="submit" disabled={savingEdit} className="btn-primary" style={{ flex: 1 }}>
                <Save size={16} />
                <span>{savingEdit ? 'Guardando...' : 'Guardar Cambios'}</span>
              </button>
            </div>
          </form>
        ) : citaDetail ? (
          <div>
            {/* Badge del paciente */}
            <div style={{ marginBottom: '10px' }}>
              {citaDetail.familiar_nombre ? (
                <span
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '4px',
                    padding: '3px 10px',
                    borderRadius: 'var(--radius-full)',
                    fontSize: '0.75rem',
                    fontWeight: 800,
                    background: `${citaDetail.familiar_color || '#6366f1'}20`,
                    color: citaDetail.familiar_color || '#818cf8',
                    border: `1px solid ${citaDetail.familiar_color || '#6366f1'}40`
                  }}
                >
                  <User size={13} />
                  <span>{citaDetail.familiar_nombre} ({citaDetail.familiar_parentesco})</span>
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
            </div>

            <h2 style={{ fontSize: '1.25rem', fontWeight: 800, color: '#fff', marginBottom: '6px' }}>
              {citaDetail.titulo}
            </h2>

            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '16px' }}>
              <User size={16} color="var(--primary)" />
              <span style={{ fontSize: '0.95rem', fontWeight: 600, color: 'var(--text-main)' }}>
                Dr. {citaDetail.doctor}
              </span>
            </div>

            {/* Quick Status Selector */}
            <div style={{ marginBottom: '16px' }}>
              <label style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-muted)', display: 'block', marginBottom: '6px' }}>
                ESTADO DE LA CITA
              </label>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '6px' }}>
                {['Pendiente', 'Completada', 'Cancelada'].map((st) => (
                  <button
                    key={st}
                    onClick={() => handleStatusChange(st)}
                    style={{
                      padding: '6px 8px',
                      fontSize: '0.75rem',
                      fontWeight: 700,
                      borderRadius: 'var(--radius-sm)',
                      border: '1px solid',
                      cursor: 'pointer',
                      borderColor: citaDetail.estado === st ? 'transparent' : 'var(--border-color)',
                      background: citaDetail.estado === st
                        ? (st === 'Completada' ? 'var(--status-completed)' : st === 'Cancelada' ? 'var(--status-cancelled)' : 'var(--status-pending)')
                        : 'rgba(255,255,255,0.04)',
                      color: citaDetail.estado === st ? '#fff' : 'var(--text-muted)',
                      transition: 'all 0.2s ease'
                    }}
                  >
                    {st}
                  </button>
                ))}
              </div>
            </div>

            {/* Date, Time & Location Cards */}
            <div style={{ background: 'rgba(15, 23, 42, 0.5)', border: '1px solid var(--border-color)', borderRadius: 'var(--radius-md)', padding: '12px', marginBottom: '16px', display: 'flex', flexDirection: 'column', gap: '8px', fontSize: '0.88rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--text-main)' }}>
                <Calendar size={16} color="var(--secondary)" />
                <span>Fecha: <strong>{citaDetail.fecha}</strong></span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--text-main)' }}>
                <Clock size={16} color="var(--secondary)" />
                <span>Hora: <strong>{citaDetail.hora}</strong></span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--text-main)' }}>
                <MapPin size={16} color="#f43f5e" />
                <span>Lugar: <strong>{citaDetail.lugar}</strong></span>
              </div>
              {citaDetail.notas && (
                <div style={{ marginTop: '6px', paddingTop: '6px', borderTop: '1px dashed var(--border-color)', color: 'var(--text-muted)', fontSize: '0.82rem' }}>
                  <strong>Notas:</strong> {citaDetail.notas}
                </div>
              )}
            </div>

            {/* Botón de Sincronización Directa a Google Calendar */}
            <button
              type="button"
              onClick={handleOpenGoogleCalendar}
              style={{
                width: '100%',
                background: 'linear-gradient(135deg, #4285F4, #1a73e8)',
                color: '#ffffff',
                fontWeight: 700,
                fontSize: '0.88rem',
                border: 'none',
                borderRadius: 'var(--radius-md)',
                padding: '10px 14px',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '8px',
                marginBottom: '16px',
                boxShadow: '0 4px 12px rgba(66, 133, 244, 0.3)'
              }}
            >
              <CalendarPlus size={18} />
              <span>Guardar Recordatorio en Google Calendar</span>
            </button>

            {/* Document Checklist Component */}
            <DocumentChecklist
              citaId={citaId}
              documentos={citaDetail.documentos}
              onUpdate={() => {
                fetchDetail();
                onUpdate();
              }}
            />

            {/* Actions */}
            <div style={{ marginTop: '20px', paddingTop: '14px', borderTop: '1px solid var(--border-color)', display: 'flex', justifyContent: 'flex-end' }}>
              <button
                onClick={handleDeleteCita}
                style={{
                  background: 'rgba(239, 68, 68, 0.15)',
                  color: '#ef4444',
                  border: '1px solid rgba(239, 68, 68, 0.3)',
                  borderRadius: 'var(--radius-md)',
                  padding: '8px 14px',
                  fontSize: '0.85rem',
                  fontWeight: 600,
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px'
                }}
              >
                <Trash2 size={16} />
                <span>Eliminar Cita</span>
              </button>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
};
