import React, { useState, useEffect, useRef } from 'react';
import { X, Users, UserPlus, Trash2, Pencil, Check } from 'lucide-react';
import { api } from '../services/api';
import { useToast } from '../context/ToastContext';
import { EDITORIAL_FAMILY_COLORS } from '../utils/dateUtils';
import { useModalA11y } from '../hooks/useModalA11y';

const EMPTY_FORM = {
  nombre: '',
  parentesco: 'Madre',
  documento_identidad: '',
  color_tag: EDITORIAL_FAMILY_COLORS[0].hex
};

export const FamilyManagerModal = ({ isOpen, familiares = [], onClose, onUpdate }) => {
  const { showToast, confirm } = useToast();
  const [editingId, setEditingId] = useState(null);
  const [formData, setFormData] = useState(EMPTY_FORM);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (isOpen) {
      setEditingId(null);
      setFormData(EMPTY_FORM);
      setError(null);
    }
  }, [isOpen]);

  const dialogRef = useRef(null);
  useModalA11y(isOpen, onClose, dialogRef);

  if (!isOpen) return null;

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleStartEdit = (fam) => {
    setEditingId(fam.id);
    setError(null);
    setFormData({
      nombre: fam.nombre || '',
      parentesco: fam.parentesco || 'Otro',
      documento_identidad: fam.documento_identidad || '',
      color_tag: fam.color_tag || EDITORIAL_FAMILY_COLORS[0].hex
    });
  };

  const handleCancelEdit = () => {
    setEditingId(null);
    setFormData(EMPTY_FORM);
    setError(null);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.nombre.trim()) return;

    setSubmitting(true);
    setError(null);
    try {
      const payload = {
        nombre: formData.nombre.trim(),
        parentesco: formData.parentesco,
        documento_identidad: formData.documento_identidad.trim(),
        color_tag: formData.color_tag
      };

      if (editingId) {
        const res = await api.put(`/familiares/${editingId}`, payload);
        if (res.success) {
          showToast('Familiar actualizado correctamente.', 'success');
          setEditingId(null);
          setFormData(EMPTY_FORM);
          onUpdate({ type: 'updated', familiar: res.familiar });
        }
      } else {
        const res = await api.post('/familiares', payload);
        if (res.success) {
          showToast('Miembro familiar agregado.', 'success');
          setFormData({
            ...EMPTY_FORM,
            color_tag: EDITORIAL_FAMILY_COLORS[(familiares.length + 1) % EDITORIAL_FAMILY_COLORS.length].hex
          });
          onUpdate({ type: 'created', familiar: res.familiar });
        }
      }
    } catch (err) {
      setError(err.message || 'Error al guardar familiar.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (fam) => {
    const ok = await confirm({
      title: 'Eliminar miembro familiar',
      message: `¿Eliminar a ${fam.nombre} (${fam.parentesco}) de tu núcleo familiar? Sus citas ya agendadas se conservarán en tu cuenta.`,
      confirmText: 'Sí, eliminar'
    });
    if (!ok) return;

    try {
      await api.delete(`/familiares/${fam.id}`);
      if (editingId === fam.id) handleCancelEdit();
      showToast(`${fam.nombre} fue eliminado del núcleo familiar.`, 'info');
      onUpdate({ type: 'deleted', familiarId: fam.id });
    } catch (err) {
      showToast(err.message || 'Error al eliminar familiar.', 'error');
    }
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div
        ref={dialogRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="family-modal-title"
        className="modal-content"
        onClick={(e) => e.stopPropagation()}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Users size={20} color="var(--brand)" />
            <h2 id="family-modal-title" className="font-serif" style={{ fontSize: '1.3rem', fontWeight: 600, color: 'var(--ink-primary)' }}>
              Núcleo familiar
            </h2>
          </div>
          <button type="button" onClick={onClose} className="btn-ghost" style={{ minWidth: '40px', minHeight: '40px', padding: '8px' }} aria-label="Cerrar">
            <X size={19} />
          </button>
        </div>

        <p style={{ fontSize: '0.84rem', color: 'var(--ink-muted)', marginBottom: '16px' }}>
          Agrega o edita a las personas a tu cargo para llevar su agenda médica y documentos en orden.
        </p>

        {error && (
          <div role="alert" style={{ padding: '10px 13px', backgroundColor: 'var(--status-cancelled-bg)', color: 'var(--status-cancelled)', borderRadius: 'var(--radius-sm)', fontSize: '0.84rem', fontWeight: 600, marginBottom: '14px' }}>
            {error}
          </div>
        )}

        <div style={{ marginBottom: '18px' }}>
          <h3 style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--ink-secondary)', marginBottom: '10px' }}>
            Integrantes registrados ({familiares.length})
          </h3>

          {familiares.length > 0 ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {familiares.map((fam) => (
                <div
                  key={fam.id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '10px 12px',
                    backgroundColor: editingId === fam.id ? 'var(--brand-soft)' : 'var(--bg-canvas)',
                    border: '1px solid var(--border)',
                    borderLeft: `4px solid ${fam.color_tag || 'var(--brand)'}`,
                    borderRadius: 'var(--radius-sm)'
                  }}
                >
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div style={{ fontSize: '0.92rem', fontWeight: 700, color: 'var(--ink-primary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{fam.nombre}</div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', fontSize: '0.75rem', color: 'var(--ink-muted)', marginTop: '2px' }}>
                      <span className="pill pill-tipo">{fam.parentesco}</span>
                      {fam.documento_identidad && <span className="tabular-nums">Doc. {fam.documento_identidad}</span>}
                    </div>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '2px', flexShrink: 0 }}>
                    <button
                      type="button"
                      onClick={() => handleStartEdit(fam)}
                      className="btn-ghost"
                      style={{ minWidth: '40px', minHeight: '40px', padding: '8px' }}
                      title="Editar"
                      aria-label={`Editar a ${fam.nombre}`}
                    >
                      <Pencil size={15} />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(fam)}
                      className="btn-ghost"
                      style={{ minWidth: '40px', minHeight: '40px', padding: '8px' }}
                      title="Eliminar"
                      aria-label={`Eliminar a ${fam.nombre}`}
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p style={{ fontSize: '0.84rem', color: 'var(--ink-muted)', textAlign: 'center', padding: '12px' }}>
              Aún no has registrado familiares.
            </p>
          )}
        </div>

        <form onSubmit={handleSubmit} style={{ backgroundColor: 'var(--bg-canvas)', padding: '14px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
            <h3 style={{ fontSize: '0.86rem', fontWeight: 700, color: 'var(--ink-primary)', display: 'flex', alignItems: 'center', gap: '6px' }}>
              {editingId ? <Pencil size={14} color="var(--brand)" /> : <UserPlus size={15} color="var(--brand)" />}
              <span>{editingId ? 'Editar familiar' : 'Agregar nuevo familiar'}</span>
            </h3>
            {editingId && (
              <button type="button" onClick={handleCancelEdit} className="btn-ghost" style={{ padding: '2px 6px', fontSize: '0.76rem' }}>
                Cancelar
              </button>
            )}
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            <div>
              <label htmlFor="fam-nombre" className="field-label">Nombre completo *</label>
              <input
                id="fam-nombre"
                type="text"
                name="nombre"
                placeholder="Ej: Carmenza Muñoz"
                value={formData.nombre}
                onChange={handleChange}
                required
                className="input-field"
              />
            </div>

            <div className="form-row-2">
              <div>
                <label htmlFor="fam-parentesco" className="field-label">Parentesco *</label>
                <select id="fam-parentesco" name="parentesco" value={formData.parentesco} onChange={handleChange} className="input-field">
                  <option value="Madre">Madre</option>
                  <option value="Padre">Padre</option>
                  <option value="Cónyuge">Cónyuge / Esposo(a)</option>
                  <option value="Hijo/a">Hijo / Hija</option>
                  <option value="Hermano/a">Hermano / Hermana</option>
                  <option value="Abuelo/a">Abuelo / Abuela</option>
                  <option value="Otro">Otro familiar</option>
                </select>
              </div>
              <div>
                <label htmlFor="fam-documento" className="field-label">Documento (opcional)</label>
                <input
                  id="fam-documento"
                  type="text"
                  name="documento_identidad"
                  placeholder="Cédula o TI"
                  value={formData.documento_identidad}
                  onChange={handleChange}
                  className="input-field tabular-nums"
                />
              </div>
            </div>

            <div>
              <span className="field-label">Color identificador</span>
              <div style={{ display: 'flex', gap: '10px', alignItems: 'center', flexWrap: 'wrap' }}>
                {EDITORIAL_FAMILY_COLORS.map((c) => {
                  const selected = formData.color_tag === c.hex;
                  return (
                    <button
                      key={c.hex}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => setFormData({ ...formData, color_tag: c.hex })}
                      title={c.label}
                      aria-label={`Color ${c.label}`}
                      style={{
                        width: '34px',
                        height: '34px',
                        borderRadius: '50%',
                        backgroundColor: c.hex,
                        border: selected ? '2px solid var(--ink-primary)' : '2px solid transparent',
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        transition: 'transform 0.15s ease',
                        transform: selected ? 'scale(1.08)' : 'scale(1)'
                      }}
                    >
                      {selected && <Check size={14} color="#fff" strokeWidth={3} />}
                    </button>
                  );
                })}
              </div>
            </div>

            <button type="submit" disabled={submitting || !formData.nombre.trim()} className="btn-primary" style={{ marginTop: '4px' }}>
              {submitting ? 'Guardando...' : editingId ? 'Actualizar familiar' : 'Guardar familiar'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
