import React, { useState, useEffect } from 'react';
import { X, Users, UserPlus, Trash2, Pencil, Check } from 'lucide-react';
import { api } from '../services/api';
import { useToast } from '../context/ToastContext';

const COLOR_PALETTE = [
  { hex: '#ec4899', label: 'Rosa' },
  { hex: '#6366f1', label: 'Índigo' },
  { hex: '#10b981', label: 'Esmeralda' },
  { hex: '#f59e0b', label: 'Ámbar' },
  { hex: '#06b6d4', label: 'Cian' },
  { hex: '#8b5cf6', label: 'Violeta' }
];

const EMPTY_FORM = {
  nombre: '',
  parentesco: 'Madre',
  documento_identidad: '',
  color_tag: '#ec4899'
};

export const FamilyManagerModal = ({ isOpen, onClose, onUpdate }) => {
  const { showToast, confirm } = useToast();
  const [familiares, setFamiliares] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editingId, setEditingId] = useState(null);
  const [formData, setFormData] = useState(EMPTY_FORM);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);

  const fetchFamiliares = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.get('/familiares');
      if (res.success && res.familiares) {
        setFamiliares(res.familiares);
      }
    } catch (err) {
      setError(err.message || 'Error al cargar miembros del grupo familiar.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      setEditingId(null);
      setFormData(EMPTY_FORM);
      fetchFamiliares();
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value
    });
  };

  const handleStartEdit = (fam) => {
    setEditingId(fam.id);
    setError(null);
    setFormData({
      nombre: fam.nombre || '',
      parentesco: fam.parentesco || 'Otro',
      documento_identidad: fam.documento_identidad || '',
      color_tag: fam.color_tag || '#6366f1'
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
          fetchFamiliares();
          onUpdate();
        }
      } else {
        const res = await api.post('/familiares', payload);
        if (res.success) {
          showToast('Miembro familiar agregado.', 'success');
          setFormData({
            ...EMPTY_FORM,
            color_tag: COLOR_PALETTE[(familiares.length + 1) % COLOR_PALETTE.length].hex
          });
          fetchFamiliares();
          onUpdate();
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
      if (editingId === fam.id) {
        handleCancelEdit();
      }
      showToast(`${fam.nombre} fue eliminado del núcleo familiar.`, 'info');
      fetchFamiliares();
      onUpdate(fam.id);
    } catch (err) {
      showToast(err.message || 'Error al eliminar familiar.', 'error');
    }
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content" onClick={(e) => e.stopPropagation()}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Users size={22} color="var(--primary)" />
            <h2 style={{ fontSize: '1.2rem', fontWeight: 800, color: '#fff' }}>Núcleo Familiar</h2>
          </div>
          <button onClick={onClose} style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer' }}>
            <X size={20} />
          </button>
        </div>

        <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)', marginBottom: '16px' }}>
          Administra las personas a tu cargo (madre, cónyuge, hijos) para agendar sus citas médicas y llevar su checklist de documentos.
        </p>

        {error && (
          <div style={{ padding: '10px 14px', background: 'rgba(239, 68, 68, 0.15)', border: '1px solid rgba(239, 68, 68, 0.3)', borderRadius: 'var(--radius-md)', color: '#f87171', fontSize: '0.85rem', marginBottom: '14px' }}>
            {error}
          </div>
        )}

        {/* Lista de Miembros Actuales */}
        <div style={{ marginBottom: '20px' }}>
          <h4 style={{ fontSize: '0.85rem', fontWeight: 700, color: 'var(--text-main)', marginBottom: '10px' }}>
            Miembros Registrados ({familiares.length})
          </h4>

          {loading ? (
            <div className="skeleton" style={{ height: '60px' }} />
          ) : familiares.length > 0 ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {familiares.map((fam) => (
                <div
                  key={fam.id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '10px 14px',
                    background: editingId === fam.id ? 'rgba(99, 102, 241, 0.12)' : 'rgba(15, 23, 42, 0.6)',
                    border: editingId === fam.id ? '1px solid rgba(99, 102, 241, 0.45)' : '1px solid var(--border-color)',
                    borderLeft: `4px solid ${fam.color_tag || 'var(--primary)'}`,
                    borderRadius: 'var(--radius-md)'
                  }}
                >
                  <div>
                    <h5 style={{ fontSize: '0.95rem', fontWeight: 700, color: '#fff' }}>
                      {fam.nombre}
                    </h5>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '2px' }}>
                      <span style={{ background: `${fam.color_tag}25`, color: fam.color_tag, padding: '2px 8px', borderRadius: 'var(--radius-full)', fontWeight: 700 }}>
                        {fam.parentesco}
                      </span>
                      {fam.documento_identidad && <span>Doc: {fam.documento_identidad}</span>}
                    </div>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                    <button
                      type="button"
                      onClick={() => handleStartEdit(fam)}
                      style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', padding: '6px' }}
                      title="Editar miembro"
                    >
                      <Pencil size={15} />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(fam)}
                      style={{ background: 'none', border: 'none', color: 'var(--text-dim)', cursor: 'pointer', padding: '6px' }}
                      title="Eliminar miembro"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p style={{ fontSize: '0.85rem', color: 'var(--text-dim)', fontStyle: 'italic', textAlign: 'center', padding: '12px' }}>
              Aún no has registrado familiares. Agrega a tu madre, esposo o hijos a continuación.
            </p>
          )}
        </div>

        {/* Formulario para Agregar o Editar Miembro */}
        <form onSubmit={handleSubmit} style={{ background: 'rgba(30, 41, 59, 0.5)', padding: '14px', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-color)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
            <h4 style={{ fontSize: '0.85rem', fontWeight: 700, color: 'var(--text-main)', display: 'flex', alignItems: 'center', gap: '6px' }}>
              {editingId ? <Pencil size={15} color="var(--secondary)" /> : <UserPlus size={16} color="var(--primary)" />}
              <span>{editingId ? 'Editar Familiar' : 'Agregar Nuevo Familiar'}</span>
            </h4>
            {editingId && (
              <button
                type="button"
                onClick={handleCancelEdit}
                style={{ background: 'none', border: 'none', color: 'var(--text-muted)', fontSize: '0.78rem', cursor: 'pointer' }}
              >
                Cancelar edición
              </button>
            )}
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            <div>
              <label style={{ fontSize: '0.78rem', color: 'var(--text-muted)', display: 'block', marginBottom: '4px' }}>
                Nombre Completo *
              </label>
              <input
                type="text"
                name="nombre"
                placeholder="Ej: Carmenza Muñoz"
                value={formData.nombre}
                onChange={handleChange}
                required
                className="input-field"
              />
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
              <div>
                <label style={{ fontSize: '0.78rem', color: 'var(--text-muted)', display: 'block', marginBottom: '4px' }}>
                  Parentesco *
                </label>
                <select name="parentesco" value={formData.parentesco} onChange={handleChange} className="input-field">
                  <option value="Madre">Madre</option>
                  <option value="Padre">Padre</option>
                  <option value="Cónyuge">Cónyuge / Esposo(a)</option>
                  <option value="Hijo/a">Hijo / Hija</option>
                  <option value="Hermano/a">Hermano / Hermana</option>
                  <option value="Abuelo/a">Abuelo / Abuela</option>
                  <option value="Otro">Otro Familiar</option>
                </select>
              </div>

              <div>
                <label style={{ fontSize: '0.78rem', color: 'var(--text-muted)', display: 'block', marginBottom: '4px' }}>
                  Cédula / DNI (Opcional)
                </label>
                <input
                  type="text"
                  name="documento_identidad"
                  placeholder="Número de doc."
                  value={formData.documento_identidad}
                  onChange={handleChange}
                  className="input-field"
                />
              </div>
            </div>

            {/* Selector de Color Distintivo */}
            <div>
              <label style={{ fontSize: '0.78rem', color: 'var(--text-muted)', display: 'block', marginBottom: '6px' }}>
                Color de Etiqueta
              </label>
              <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
                {COLOR_PALETTE.map((c) => {
                  const selected = formData.color_tag === c.hex;
                  return (
                    <button
                      key={c.hex}
                      type="button"
                      onClick={() => setFormData({ ...formData, color_tag: c.hex })}
                      title={c.label}
                      aria-label={`Color ${c.label}`}
                      style={{
                        width: '28px',
                        height: '28px',
                        borderRadius: '50%',
                        background: c.hex,
                        border: selected ? '2px solid #ffffff' : '2px solid transparent',
                        boxShadow: selected ? `0 0 0 2px ${c.hex}` : 'none',
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        transition: 'transform 0.15s ease',
                        transform: selected ? 'scale(1.1)' : 'scale(1)'
                      }}
                    >
                      {selected && <Check size={14} color="#fff" strokeWidth={3} />}
                    </button>
                  );
                })}
              </div>
            </div>

            <button type="submit" disabled={submitting || !formData.nombre.trim()} className="btn-primary" style={{ marginTop: '6px', padding: '10px' }}>
              {submitting ? 'Guardando...' : editingId ? 'Actualizar Familiar' : 'Guardar Familiar'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
