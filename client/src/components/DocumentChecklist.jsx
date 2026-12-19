import React, { useState, useRef } from 'react';
import { CheckSquare, Square, Plus, Trash2, Paperclip, FileText, Image, ExternalLink, X, Loader2 } from 'lucide-react';
import { api } from '../services/api';
import { useToast } from '../context/ToastContext';
import { formatFileSize } from '../utils/formatters';

const MAX_SIZE_BYTES = 10 * 1024 * 1024;
const ALLOWED_TYPES = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'];

export const DocumentChecklist = ({ citaId, documentos, onUpdate }) => {
  const { showToast, confirm } = useToast();
  const [newDocName, setNewDocName] = useState('');
  const [newDocCategory, setNewDocCategory] = useState('Orden Médica');
  const [loading, setLoading] = useState(false);
  const [uploadingDocId, setUploadingDocId] = useState(null);
  const [openingDocId, setOpeningDocId] = useState(null);
  const fileInputRef = useRef(null);
  const targetDocIdRef = useRef(null);

  const handleToggle = async (docId, e) => {
    e.stopPropagation();
    try {
      const res = await api.patch(`/documentos/${docId}/toggle`);
      if (res.success && res.documento) {
        onUpdate({ type: 'updated', documento: res.documento });
      }
    } catch (err) {
      showToast(err.message || 'Error al actualizar documento.', 'error');
    }
  };

  const handleAddDocument = async (e) => {
    e.preventDefault();
    if (!newDocName.trim()) return;

    setLoading(true);
    try {
      const res = await api.post(`/citas/${citaId}/documentos`, {
        nombre: newDocName.trim(),
        categoria: newDocCategory
      });
      setNewDocName('');
      showToast('Requisito agregado al checklist.', 'success');
      if (res.success && res.documento) {
        onUpdate({ type: 'added', documento: res.documento });
      }
    } catch (err) {
      showToast(err.message || 'Error al añadir documento.', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (doc, e) => {
    e.stopPropagation();
    const ok = await confirm({
      title: 'Eliminar requisito',
      message: `¿Eliminar "${doc.nombre}"${doc.file_name ? ' y su archivo adjunto' : ''} de la lista de chequeo?`,
      confirmText: 'Eliminar'
    });
    if (!ok) return;

    try {
      await api.delete(`/documentos/${doc.id}`);
      showToast('Requisito eliminado.', 'info');
      onUpdate({ type: 'deleted', docId: doc.id, hadFile: Boolean(doc.file_name) });
    } catch (err) {
      showToast(err.message || 'Error al eliminar documento.', 'error');
    }
  };

  const triggerFilePicker = (docId, e) => {
    e.stopPropagation();
    targetDocIdRef.current = docId;
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
      fileInputRef.current.click();
    }
  };

  const handleFileSelected = async (e) => {
    const file = e.target.files?.[0];
    const docId = targetDocIdRef.current;
    if (!file || !docId) return;

    if (!ALLOWED_TYPES.includes(file.type)) {
      showToast('Solo se permiten archivos PDF o imágenes (JPG, PNG, WEBP).', 'error');
      return;
    }

    if (file.size > MAX_SIZE_BYTES) {
      showToast('El archivo supera el límite de 10 MB.', 'error');
      return;
    }

    setUploadingDocId(docId);
    try {
      const formData = new FormData();
      formData.append('file', file);
      const res = await api.upload(`/documentos/${docId}/file`, formData);
      showToast('Archivo adjuntado y marcado como listo.', 'success');
      if (res.success && res.documento) {
        onUpdate({ type: 'file_uploaded', documento: res.documento });
      }
    } catch (err) {
      showToast(err.message || 'Error al subir el archivo.', 'error');
    } finally {
      setUploadingDocId(null);
      targetDocIdRef.current = null;
    }
  };

  const handleOpenFile = async (doc, e) => {
    e.stopPropagation();
    setOpeningDocId(doc.id);
    try {
      await api.openProtectedFile(doc.id);
    } catch (err) {
      showToast(err.message || 'No se pudo abrir el archivo adjunto.', 'error');
    } finally {
      setOpeningDocId(null);
    }
  };

  const handleRemoveFile = async (doc, e) => {
    e.stopPropagation();
    const ok = await confirm({
      title: 'Quitar archivo adjunto',
      message: `¿Eliminar el archivo "${doc.file_name}" de este requisito?`,
      confirmText: 'Quitar archivo'
    });
    if (!ok) return;

    try {
      const res = await api.delete(`/documentos/${doc.id}/file`);
      showToast('Archivo adjunto eliminado.', 'info');
      if (res.success && res.documento) {
        onUpdate({ type: 'file_removed', documento: res.documento });
      }
    } catch (err) {
      showToast(err.message || 'Error al quitar el archivo.', 'error');
    }
  };

  return (
    <div style={{ marginTop: '14px' }}>
      <h3 style={{ fontSize: '0.88rem', fontWeight: 700, color: 'var(--ink-primary)', marginBottom: '3px' }}>
        Requisitos y documentos clínicos
      </h3>
      <p style={{ fontSize: '0.75rem', color: 'var(--ink-muted)', marginBottom: '12px' }}>
        Adjunta fotos o PDFs (máx. 10 MB) en almacenamiento privado para llevarlos a la consulta.
      </p>

      <input
        ref={fileInputRef}
        type="file"
        accept="application/pdf,image/jpeg,image/png,image/webp"
        onChange={handleFileSelected}
        style={{ display: 'none' }}
      />

      <div style={{ marginBottom: '12px' }}>
        {documentos && documentos.length > 0 ? (
          documentos.map((doc) => {
            const isUploading = uploadingDocId === doc.id;
            const isOpening = openingDocId === doc.id;
            const isPdf = doc.file_mime === 'application/pdf';

            return (
              <div key={doc.id} className={`checklist-item ${doc.completado ? 'completed' : ''}`}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={Boolean(doc.completado)}
                    onClick={(e) => handleToggle(doc.id, e)}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '10px',
                      flex: 1,
                      minWidth: 0,
                      background: 'none',
                      border: 'none',
                      padding: '4px 0',
                      cursor: 'pointer',
                      textAlign: 'left'
                    }}
                  >
                    {doc.completado ? (
                      <CheckSquare size={19} color="var(--status-completed)" style={{ flexShrink: 0 }} />
                    ) : (
                      <Square size={19} color="var(--ink-muted)" style={{ flexShrink: 0 }} />
                    )}
                    <div style={{ minWidth: 0 }}>
                      <span className="item-text" style={{ fontSize: '0.88rem', fontWeight: 600, color: 'var(--ink-primary)', display: 'block' }}>
                        {doc.nombre}
                      </span>
                      <span style={{ fontSize: '0.7rem', color: 'var(--ink-muted)' }}>{doc.categoria}</span>
                    </div>
                  </button>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '4px', flexShrink: 0 }}>
                    <button
                      type="button"
                      onClick={(e) => triggerFilePicker(doc.id, e)}
                      disabled={isUploading}
                      className="btn-secondary"
                      style={{ padding: '6px 10px', fontSize: '0.73rem', minHeight: '36px' }}
                      title={doc.file_name ? 'Reemplazar archivo' : 'Adjuntar foto o PDF'}
                    >
                      {isUploading ? <Loader2 size={13} className="spin" /> : <Paperclip size={13} />}
                      <span>{isUploading ? 'Subiendo' : doc.file_name ? 'Cambiar' : 'Adjuntar'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={(e) => handleDelete(doc, e)}
                      className="btn-ghost"
                      style={{ minWidth: '36px', minHeight: '36px', padding: '6px' }}
                      title="Eliminar requisito"
                      aria-label={`Eliminar requisito ${doc.nombre}`}
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>

                {doc.file_name && (
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '8px',
                      padding: '6px 10px',
                      borderRadius: 'var(--radius-xs)',
                      backgroundColor: 'var(--bg-surface)',
                      border: '1px solid var(--border)'
                    }}
                  >
                    <button
                      type="button"
                      onClick={(e) => handleOpenFile(doc, e)}
                      disabled={isOpening}
                      style={{
                        background: 'none',
                        border: 'none',
                        color: 'var(--brand-ink)',
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '6px',
                        fontSize: '0.78rem',
                        fontWeight: 600,
                        minWidth: 0,
                        flex: 1,
                        textAlign: 'left'
                      }}
                    >
                      {isPdf ? <FileText size={14} style={{ flexShrink: 0 }} /> : <Image size={14} style={{ flexShrink: 0 }} />}
                      <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {isOpening ? 'Abriendo enlace seguro...' : doc.file_name}
                      </span>
                      {doc.file_size ? (
                        <span style={{ fontSize: '0.7rem', color: 'var(--ink-muted)', flexShrink: 0 }} className="tabular-nums">
                          ({formatFileSize(doc.file_size)})
                        </span>
                      ) : null}
                      <ExternalLink size={12} style={{ flexShrink: 0 }} />
                    </button>

                    <button
                      type="button"
                      onClick={(e) => handleRemoveFile(doc, e)}
                      className="btn-ghost"
                      style={{ minWidth: '36px', minHeight: '36px', padding: '6px' }}
                      title="Quitar archivo adjunto"
                      aria-label={`Quitar archivo adjunto de ${doc.nombre}`}
                    >
                      <X size={14} />
                    </button>
                  </div>
                )}
              </div>
            );
          })
        ) : (
          <p style={{ fontSize: '0.84rem', color: 'var(--ink-muted)', textAlign: 'center', padding: '12px' }}>
            No hay documentos registrados para esta cita.
          </p>
        )}
      </div>

      {/* Agregar nuevo documento */}
      <form onSubmit={handleAddDocument} className="checklist-add-form">
        <input
          type="text"
          aria-label="Nombre del nuevo requisito o documento"
          placeholder="Añadir requisito, orden o historia clínica..."
          value={newDocName}
          onChange={(e) => setNewDocName(e.target.value)}
          className="input-field"
          style={{ padding: '8px 11px', fontSize: '0.84rem', flex: 1 }}
        />
        <div className="checklist-add-controls">
          <select
            aria-label="Categoría del nuevo requisito"
            value={newDocCategory}
            onChange={(e) => setNewDocCategory(e.target.value)}
            className="input-field"
            style={{ flex: 1, minWidth: '130px', padding: '8px', fontSize: '0.8rem' }}
          >
            <option value="Orden Médica">Orden Médica</option>
            <option value="Historia Clínica">Historia Clínica</option>
            <option value="Examen">Examen</option>
            <option value="Resultado">Resultado</option>
            <option value="Identificación">Identificación</option>
            <option value="Requisito">Otro</option>
          </select>
          <button
            type="submit"
            className="btn-primary"
            disabled={loading || !newDocName.trim()}
            style={{ padding: '8px 12px', height: '38px', flexShrink: 0 }}
            aria-label="Añadir requisito"
          >
            <Plus size={16} />
          </button>
        </div>
      </form>
    </div>
  );
};
