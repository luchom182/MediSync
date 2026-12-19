import React, { useState, useEffect, useCallback, useRef } from 'react';
import { X, Calendar, Clock, MapPin, Stethoscope, Trash2, CalendarPlus, Pencil, Save, Share2, Pill } from 'lucide-react';
import { DocumentChecklist } from './DocumentChecklist';
import { api } from '../services/api';
import { useToast } from '../context/ToastContext';
import { formatDateParts, formatHourShort } from '../utils/dateUtils';
import { TIPOS, ESTADOS, ESPECIALIDADES, getEstadoLabel } from '../utils/constants';
import { useModalA11y } from '../hooks/useModalA11y';

const buildEditForm = (c) => ({
  familiar_id: c.familiar_id ? String(c.familiar_id) : '',
  tipo: c.tipo || 'Consulta',
  estado: c.estado || 'Pendiente',
  titulo: c.titulo || '',
  especialidad: c.especialidad || 'Medicina General',
  doctor: c.doctor || '',
  fecha: c.fecha || '',
  hora: (c.hora || '').slice(0, 5),
  lugar: c.lugar || '',
  notas: c.notas || ''
});

const summarizeDocs = (docs = []) => ({
  total_documentos: docs.length,
  documentos_completados: docs.filter((d) => Number(d.completado) === 1).length,
  archivos_adjuntos: docs.filter((d) => Boolean(d.file_name || d.file_path)).length
});

export const AppointmentDetailModal = ({ citaId, isOpen, familiares = [], onClose, onUpdate }) => {
  const { showToast, confirm } = useToast();
  const [citaDetail, setCitaDetail] = useState(null);
  const citaDetailRef = useRef(null);
  citaDetailRef.current = citaDetail;
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [isEditing, setIsEditing] = useState(false);
  const [savingEdit, setSavingEdit] = useState(false);
  const [editForm, setEditForm] = useState({
    familiar_id: '',
    tipo: 'Consulta',
    estado: 'Pendiente',
    titulo: '',
    especialidad: 'Medicina General',
    doctor: '',
    fecha: '',
    hora: '',
    lugar: '',
    notas: ''
  });

  useEffect(() => {
    if (!isOpen || !citaId) return;

    const controller = new AbortController();
    let cancelled = false;

    setIsEditing(false);
    setLoading(true);
    setError(null);

    api
      .get(`/citas/${citaId}`, { signal: controller.signal })
      .then((citaRes) => {
        if (cancelled) return;
        if (citaRes.success && citaRes.cita) {
          setCitaDetail(citaRes.cita);
          setEditForm(buildEditForm(citaRes.cita));
        }
      })
      .catch((err) => {
        if (!cancelled && err?.name !== 'AbortError') {
          setError(err.message || 'Error al cargar detalle de la cita.');
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [isOpen, citaId]);

  const handleDocumentChange = useCallback(
    (change) => {
      const current = citaDetailRef.current;
      if (!change || !current) return;

      const prevDocs = current.documentos || [];
      let nextDocs = prevDocs;

      if (change.type === 'added' && change.documento) {
        nextDocs = [...prevDocs, change.documento];
      } else if (
        (change.type === 'updated' || change.type === 'file_uploaded' || change.type === 'file_removed') &&
        change.documento
      ) {
        nextDocs = prevDocs.map((d) => (d.id === change.documento.id ? change.documento : d));
      } else if (change.type === 'deleted') {
        nextDocs = prevDocs.filter((d) => d.id !== change.docId);
      }

      const counts = summarizeDocs(nextDocs);
      const vaultChanged =
        change.type === 'file_uploaded' ||
        change.type === 'file_removed' ||
        (change.type === 'deleted' && change.hadFile);

      setCitaDetail((prev) => (prev ? { ...prev, documentos: nextDocs } : prev));
      onUpdate({
        type: 'cita_docs_updated',
        citaId: current.id,
        counts,
        vaultChanged
      });
    },
    [onUpdate]
  );

  const dialogRef = useRef(null);
  useModalA11y(isOpen, onClose, dialogRef);

  if (!isOpen) return null;

  const handleStatusChange = async (newEstado) => {
    const isMedicamento = citaDetail?.tipo === 'Medicamento';
    if (newEstado !== 'Por agendar' && !isMedicamento && (!citaDetail?.fecha || !citaDetail?.hora || !citaDetail?.lugar)) {
      setEditForm((prev) => ({ ...prev, estado: newEstado }));
      setIsEditing(true);
      showToast('Completa fecha, hora y lugar para pasar esta cita a programada.', 'info');
      return;
    }

    try {
      const res = await api.put(`/citas/${citaId}`, { estado: newEstado });
      showToast(`Estado actualizado a ${getEstadoLabel(newEstado, citaDetail?.tipo)}.`, 'success');
      if (res.success && res.cita) {
        setCitaDetail(res.cita);
        setEditForm(buildEditForm(res.cita));
        onUpdate({ type: 'cita_updated', cita: res.cita });
      }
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
      if (res.success && res.cita) {
        setCitaDetail(res.cita);
        setEditForm(buildEditForm(res.cita));
        setIsEditing(false);
        showToast('Cambios guardados correctamente.', 'success');
        onUpdate({ type: 'cita_updated', cita: res.cita });
      }
    } catch (err) {
      showToast(err.message || 'Error al actualizar la cita.', 'error');
    } finally {
      setSavingEdit(false);
    }
  };

  const handleDeleteCita = async () => {
    const isMed = citaDetail?.tipo === 'Medicamento';
    const ok = await confirm({
      title: isMed ? 'Eliminar medicamento' : 'Eliminar cita médica',
      message: isMed
        ? '¿Estás seguro de eliminar este medicamento, su checklist y los archivos adjuntos? Esta acción no se puede deshacer.'
        : '¿Estás seguro de eliminar esta cita, su checklist y los archivos adjuntos? Esta acción no se puede deshacer.',
      confirmText: 'Sí, eliminar'
    });
    if (!ok) return;

    try {
      await api.delete(`/citas/${citaId}`);
      showToast(isMed ? 'Medicamento eliminado.' : 'Cita eliminada.', 'info');
      const hadFiles = (citaDetail?.documentos || []).some((d) => Boolean(d.file_name || d.file_path));
      onUpdate({ type: 'cita_deleted', citaId, vaultChanged: hadFiles });
      onClose();
    } catch (err) {
      showToast(err.message || 'Error al eliminar cita.', 'error');
    }
  };

  const handleOpenGoogleCalendar = () => {
    if (citaDetail?.google_calendar_url) {
      window.open(citaDetail.google_calendar_url, '_blank', 'noopener,noreferrer');
    }
  };

  const handleShareWhatsApp = () => {
    if (!citaDetail) return;
    const paciente = citaDetail.familiar_nombre
      ? `${citaDetail.familiar_nombre} (${citaDetail.familiar_parentesco})`
      : 'Titular';
    const pendientes = (citaDetail.documentos || [])
      .filter((d) => !d.completado)
      .map((d) => `• ${d.nombre}`);

    const lines = [
      `*MediSync — ${citaDetail.tipo || 'Cita'}*`,
      `Paciente: ${paciente}`,
      `Motivo: ${citaDetail.titulo} (${citaDetail.especialidad})`,
      `Fecha: ${dateParts ? dateParts.full : 'Por definir'}${citaDetail.hora ? ` · ${formatHourShort(citaDetail.hora)}` : ''}`,
      citaDetail.doctor ? `Especialista: ${citaDetail.doctor}` : null,
      citaDetail.lugar ? `Lugar: ${citaDetail.lugar}` : null,
      citaDetail.notas ? `Notas: ${citaDetail.notas}` : null,
      pendientes.length > 0 ? `\nRequisitos pendientes:\n${pendientes.join('\n')}` : '\nTodos los requisitos están listos.'
    ].filter(Boolean);

    const waUrl = `https://wa.me/?text=${encodeURIComponent(lines.join('\n'))}`;
    window.open(waUrl, '_blank', 'noopener,noreferrer');
  };

  const dateParts = formatDateParts(citaDetail?.fecha);
  const isEditPorAgendar = editForm.estado === 'Por agendar';
  const isEditOptionalSchedule = isEditPorAgendar || editForm.tipo === 'Medicamento';
  const isDetailMedicamento = citaDetail?.tipo === 'Medicamento';

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div
        ref={dialogRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="detail-modal-title"
        className="modal-content"
        onClick={(e) => e.stopPropagation()}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap', marginBottom: '14px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', minWidth: 0, flex: 1 }}>
            <span
              className="pill pill-tipo"
              style={!isEditing && isDetailMedicamento ? { backgroundColor: 'var(--accent-warm-soft)', color: 'var(--accent-warm-ink)' } : undefined}
            >
              {!isEditing && isDetailMedicamento && <Pill size={11} />}
              <span>{isEditing ? 'Editando' : (citaDetail?.tipo || 'Consulta')}</span>
            </span>
            {!isEditing && citaDetail?.especialidad && (
              <span style={{ fontSize: '0.78rem', fontWeight: 600, color: 'var(--ink-muted)' }}>
                {citaDetail.especialidad}
              </span>
            )}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            {citaDetail && !isEditing && (
              <button
                type="button"
                onClick={() => setIsEditing(true)}
                className="btn-secondary"
                style={{ padding: '6px 10px', fontSize: '0.78rem', minHeight: '36px' }}
              >
                <Pencil size={13} />
                <span>Editar</span>
              </button>
            )}
            <button type="button" onClick={onClose} className="btn-ghost" style={{ minWidth: '40px', minHeight: '40px', padding: '8px' }} aria-label="Cerrar">
              <X size={19} />
            </button>
          </div>
        </div>

        {loading ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', padding: '14px 0' }}>
            <h2 id="detail-modal-title" style={{ position: 'absolute', width: '1px', height: '1px', overflow: 'hidden', clip: 'rect(0 0 0 0)' }}>
              Cargando detalle del registro
            </h2>
            <div className="skeleton" style={{ height: '24px', width: '75%' }} />
            <div className="skeleton" style={{ height: '16px', width: '45%' }} />
            <div className="skeleton" style={{ height: '90px' }} />
          </div>
        ) : error ? (
          <div role="alert" style={{ color: 'var(--status-cancelled)', padding: '16px', textAlign: 'center', fontWeight: 600 }}>
            <h2 id="detail-modal-title" style={{ fontSize: '1rem', marginBottom: '6px' }}>No se pudo cargar el registro</h2>
            <p>{error}</p>
          </div>
        ) : citaDetail && isEditing ? (
          <form onSubmit={handleSaveEdit} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <h2 id="detail-modal-title" className="font-serif" style={{ fontSize: '1.2rem', fontWeight: 600, color: 'var(--ink-primary)' }}>
              Editar registro
            </h2>
            <div className="form-row-2">
              <div>
                <label htmlFor="edit-familiar" className="field-label">Paciente</label>
                <select
                  id="edit-familiar"
                  value={editForm.familiar_id}
                  onChange={(e) => setEditForm({ ...editForm, familiar_id: e.target.value })}
                  className="input-field"
                >
                  <option value="">Titular de la cuenta</option>
                  {familiares.map((fam) => (
                    <option key={fam.id} value={fam.id}>
                      {fam.nombre} ({fam.parentesco})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="edit-estado" className="field-label">Estado</label>
                <select
                  id="edit-estado"
                  value={editForm.estado}
                  onChange={(e) => setEditForm({ ...editForm, estado: e.target.value })}
                  className="input-field"
                >
                  {ESTADOS.map((st) => (
                    <option key={st} value={st}>{getEstadoLabel(st, editForm.tipo)}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="form-row-2">
              <div>
                <label htmlFor="edit-tipo" className="field-label">Tipo</label>
                <select
                  id="edit-tipo"
                  value={editForm.tipo}
                  onChange={(e) => setEditForm({ ...editForm, tipo: e.target.value })}
                  className="input-field"
                >
                  {TIPOS.map((t) => (
                    <option key={t} value={t}>{t}</option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="edit-especialidad" className="field-label">Especialidad</label>
                <select
                  id="edit-especialidad"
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
            </div>

            <div>
              <label htmlFor="edit-titulo" className="field-label">{editForm.tipo === 'Medicamento' ? 'Nombre del medicamento *' : 'Título / Motivo *'}</label>
              <input
                id="edit-titulo"
                type="text"
                value={editForm.titulo}
                onChange={(e) => setEditForm({ ...editForm, titulo: e.target.value })}
                required
                className="input-field"
              />
            </div>

            <div className="form-row-2">
              <div>
                <label htmlFor="edit-fecha" className="field-label">Fecha {isEditOptionalSchedule ? '(opcional)' : '*'}</label>
                <input
                  id="edit-fecha"
                  type="date"
                  value={editForm.fecha}
                  onChange={(e) => setEditForm({ ...editForm, fecha: e.target.value })}
                  required={!isEditOptionalSchedule}
                  className="input-field tabular-nums"
                />
              </div>
              <div>
                <label htmlFor="edit-hora" className="field-label">Hora {isEditOptionalSchedule ? '(opcional)' : '*'}</label>
                <input
                  id="edit-hora"
                  type="time"
                  value={editForm.hora}
                  onChange={(e) => setEditForm({ ...editForm, hora: e.target.value })}
                  required={!isEditOptionalSchedule}
                  className="input-field tabular-nums"
                />
              </div>
            </div>

            <div className="form-row-2">
              <div>
                <label htmlFor="edit-doctor" className="field-label">{editForm.tipo === 'Medicamento' ? 'Médico que formula' : 'Médico / Especialista'}</label>
                <input
                  id="edit-doctor"
                  type="text"
                  value={editForm.doctor}
                  onChange={(e) => setEditForm({ ...editForm, doctor: e.target.value })}
                  className="input-field"
                />
              </div>
              <div>
                <label htmlFor="edit-lugar" className="field-label">
                  {editForm.tipo === 'Medicamento' ? 'Farmacia / Dispensario (opcional)' : `Lugar / Clínica ${isEditPorAgendar ? '(opcional)' : '*'}`}
                </label>
                <input
                  id="edit-lugar"
                  type="text"
                  value={editForm.lugar}
                  onChange={(e) => setEditForm({ ...editForm, lugar: e.target.value })}
                  required={!isEditOptionalSchedule}
                  className="input-field"
                />
              </div>
            </div>

            <div>
              <label htmlFor="edit-notas" className="field-label">Notas e indicaciones</label>
              <textarea
                id="edit-notas"
                rows={2}
                value={editForm.notas}
                onChange={(e) => setEditForm({ ...editForm, notas: e.target.value })}
                className="input-field"
              />
            </div>

            <div style={{ display: 'flex', gap: '10px', marginTop: '6px' }}>
              <button type="button" onClick={() => setIsEditing(false)} className="btn-secondary" style={{ flex: 1 }}>
                Cancelar
              </button>
              <button type="submit" disabled={savingEdit} className="btn-primary" style={{ flex: 1 }}>
                <Save size={15} />
                <span>{savingEdit ? 'Guardando...' : 'Guardar cambios'}</span>
              </button>
            </div>
          </form>
        ) : citaDetail ? (
          <div>
            {/* Paciente */}
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '7px', marginBottom: '8px', fontSize: '0.8rem', fontWeight: 700, color: 'var(--ink-secondary)' }}>
              <span style={{
                width: '9px',
                height: '9px',
                borderRadius: '50%',
                backgroundColor: citaDetail.familiar_color || 'var(--brand)'
              }} />
              <span>
                {citaDetail.familiar_nombre
                  ? `${citaDetail.familiar_nombre} · ${citaDetail.familiar_parentesco}`
                  : 'Cita personal (Titular)'}
              </span>
            </div>

            <h2 id="detail-modal-title" className="font-serif" style={{ fontSize: '1.4rem', fontWeight: 600, color: 'var(--ink-primary)', lineHeight: 1.2, marginBottom: '14px' }}>
              {citaDetail.titulo}
            </h2>

            {/* Selector rápido de estado */}
            <div style={{ marginBottom: '16px' }}>
              <span className="field-label" style={{ fontSize: '0.72rem', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                Estado
              </span>
              <div className="status-grid-4">
                {ESTADOS.map((st) => {
                  const active = citaDetail.estado === st;
                  return (
                    <button
                      key={st}
                      type="button"
                      aria-pressed={active}
                      onClick={() => handleStatusChange(st)}
                      style={{
                        padding: '7px 4px',
                        fontSize: '0.72rem',
                        fontWeight: 700,
                        borderRadius: 'var(--radius-xs)',
                        border: '1px solid',
                        cursor: 'pointer',
                        borderColor: active ? 'var(--ink-primary)' : 'var(--border)',
                        backgroundColor: active ? 'var(--ink-primary)' : 'var(--bg-surface)',
                        color: active ? 'var(--bg-surface)' : 'var(--ink-secondary)',
                        transition: 'all 0.15s ease'
                      }}
                    >
                      {getEstadoLabel(st, citaDetail.tipo)}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Tarjeta de datos clínicos */}
            <div style={{
              backgroundColor: 'var(--bg-canvas)',
              border: '1px solid var(--border)',
              borderRadius: 'var(--radius-sm)',
              padding: '13px 14px',
              marginBottom: '16px',
              display: 'flex',
              flexDirection: 'column',
              gap: '8px',
              fontSize: '0.86rem'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--ink-primary)' }}>
                <Calendar size={15} color="var(--brand)" />
                <span>Fecha: <strong className="tabular-nums">{dateParts ? dateParts.full : 'Por definir'}</strong></span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--ink-primary)' }}>
                <Clock size={15} color="var(--brand)" />
                <span>Hora: <strong className="tabular-nums">{citaDetail.hora ? formatHourShort(citaDetail.hora) : 'Por definir'}</strong></span>
              </div>
              {citaDetail.doctor && (
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--ink-primary)' }}>
                  <Stethoscope size={15} color="var(--brand)" />
                  <span>{isDetailMedicamento ? 'Formulado por' : 'Especialista'}: <strong>{citaDetail.doctor}</strong></span>
                </div>
              )}
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--ink-primary)' }}>
                <MapPin size={15} color="var(--accent-warm)" />
                <span>{isDetailMedicamento ? 'Farmacia' : 'Lugar'}: <strong>{citaDetail.lugar || 'Por definir'}</strong></span>
              </div>
              {citaDetail.notas && (
                <div style={{ marginTop: '4px', paddingTop: '8px', borderTop: '1px dashed var(--border-strong)', color: 'var(--ink-secondary)', fontSize: '0.83rem' }}>
                  <strong>Notas / Seguimiento:</strong> {citaDetail.notas}
                </div>
              )}
            </div>

            {/* Acciones rápidas: Google Calendar + Compartir por WhatsApp */}
            <div className="form-row-2" style={{ marginBottom: '16px' }}>
              {citaDetail.google_calendar_url && (
                <button
                  type="button"
                  onClick={handleOpenGoogleCalendar}
                  className="btn-secondary"
                  style={{ width: '100%', borderColor: 'var(--brand)', color: 'var(--brand-ink)', backgroundColor: 'var(--brand-soft)' }}
                >
                  <CalendarPlus size={16} />
                  <span>Google Calendar</span>
                </button>
              )}
              <button
                type="button"
                onClick={handleShareWhatsApp}
                className="btn-secondary"
                style={{ width: '100%' }}
              >
                <Share2 size={15} />
                <span>Enviar por WhatsApp</span>
              </button>
            </div>

            {/* Checklist y Adjuntos */}
            <DocumentChecklist
              citaId={citaId}
              documentos={citaDetail.documentos}
              onUpdate={handleDocumentChange}
            />

            {/* Acciones inferiores */}
            <div style={{ marginTop: '20px', paddingTop: '14px', borderTop: '1px solid var(--border)', display: 'flex', justifyContent: 'flex-end' }}>
              <button type="button" onClick={handleDeleteCita} className="btn-danger-soft">
                <Trash2 size={15} />
                <span>Eliminar registro</span>
              </button>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
};
