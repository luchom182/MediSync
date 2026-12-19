import React, { useState, useRef } from 'react';
import { CheckSquare, Square, Plus, Trash2, Tag, Paperclip, FileText, Image, ExternalLink, X, Loader2 } from 'lucide-react';
import { api } from '../services/api';
import { useToast } from '../context/ToastContext';

const MAX_SIZE_BYTES = 10 * 1024 * 1024;
const ALLOWED_TYPES = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'];

const formatFileSize = (bytes) => {
  if (!bytes) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

export const DocumentChecklist = ({ citaId, documentos, onUpdate }) => {
  const { showToast, confirm } = useToast();
  const [newDocName, setNewDocName] = useState('');
  const [newDocCategory, setNewDocCategory] = useState('Examen');
  const [loading, setLoading] = useState(false);
  const [uploadingDocId, setUploadingDocId] = useState(null);
  const [openingDocId, setOpeningDocId] = useState(null);
  const fileInputRef = useRef(null);
  const targetDocIdRef = useRef(null);

  const handleToggle = async (docId, e) => {
    e.stopPropagation();
    try {
      await api.patch(`/documentos/${docId}/toggle`);
      onUpdate();
    } catch (err) {
      showToast(err.message || 'Error al actualizar documento.', 'error');
    }
  };

  const handleAddDocument = async (e) => {
    e.preventDefault();
    if (!newDocName.trim()) return;

    setLoading(true);
    try {
      await api.post(`/citas/${citaId}/documentos`, {
        nombre: newDocName.trim(),
        categoria: newDocCategory
      });
      setNewDocName('');
      showToast('Requisito agregado al checklist.', 'success');
      onUpdate();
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
      onUpdate();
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
      await api.upload(`/documentos/${docId}/file`, formData);
      showToast('Archivo adjuntado y requisito marcado como listo.', 'success');
      onUpdate();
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
      await api.delete(`/documentos/${doc.id}/file`);
      showToast('Archivo adjunto eliminado.', 'info');
      onUpdate();
    } catch (err) {
      showToast(err.message || 'Error al quitar el archivo.', 'error');
    }
  };

  return (
    <div style={{ marginTop: '16px' }}>
      <h4 style={{ fontSize: '0.9rem', fontWeight: 700, color: 'var(--text-main)', marginBottom: '4px', display: 'flex', alignItems: 'center', gap: '6px' }}>
        Checklist de Requisitos y Exámenes
      </h4>
      <p style={{ fontSize: '0.74rem', color: 'var(--text-dim)', marginBottom: '10px' }}>
        Puedes adjuntar fotos o PDFs (máx. 10 MB) a cada requisito para llevarlos listos a la cita.
      </p>

      {/* Input oculto reutilizable para fotos y PDFs */}
      <input
        ref={fileInputRef}
        type="file"
        accept="application/pdf,image/jpeg,image/png,image/webp"
        onChange={handleFileSelected}
        style={{ display: 'none' }}
      />

      <div style={{ marginBottom: '14px' }}>
        {documentos && documentos.length > 0 ? (
          documentos.map((doc) => {
            const isUploading = uploadingDocId === doc.id;
            const isOpening = openingDocId === doc.id;
            const isPdf = doc.file_mime === 'application/pdf';

            return (
              <div
                key={doc.id}
                className={`checklist-item ${doc.completado ? 'completed' : ''}`}
                style={{ flexDirection: 'column', alignItems: 'stretch', gap: '8px' }}
              >
                <div
                  onClick={(e) => handleToggle(doc.id, e)}
                  style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', cursor: 'pointer', gap: '8px' }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flex: 1, minWidth: 0 }}>
                    {doc.completado ? (
                      <CheckSquare size={20} color="var(--status-completed)" style={{ flexShrink: 0 }} />
                    ) : (
                      <Square size={20} color="var(--text-dim)" style={{ flexShrink: 0 }} />
                    )}
                    <div style={{ minWidth: 0 }}>
                      <span className="item-text" style={{ fontSize: '0.9rem', fontWeight: 500, display: 'block' }}>
                        {doc.nombre}
                      </span>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '4px', marginTop: '2px' }}>
                        <Tag size={11} color="var(--secondary)" />
                        <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>{doc.categoria}</span>
                      </div>
                    </div>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '2px', flexShrink: 0 }}>
                    <button
                      type="button"
                      onClick={(e) => triggerFilePicker(doc.id, e)}
                      disabled={isUploading}
                      style={{
                        background: 'rgba(6, 182, 212, 0.12)',
                        border: '1px solid rgba(6, 182, 212, 0.25)',
                        borderRadius: 'var(--radius-sm)',
                        color: 'var(--secondary)',
                        cursor: 'pointer',
                        padding: '5px 8px',
                        fontSize: '0.72rem',
                        fontWeight: 700,
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '4px'
                      }}
                      title={doc.file_name ? 'Reemplazar archivo' : 'Adjuntar foto o PDF'}
                    >
                      {isUploading ? <Loader2 size={14} /> : <Paperclip size={14} />}
                      <span>{isUploading ? 'Subiendo...' : doc.file_name ? 'Cambiar' : 'Adjuntar'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={(e) => handleDelete(doc, e)}
                      style={{
                        background: 'none',
                        border: 'none',
                        color: 'var(--text-dim)',
                        cursor: 'pointer',
                        padding: '6px'
                      }}
                      title="Eliminar requisito"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                </div>

                {/* Chip de archivo adjunto privado */}
                {doc.file_name && (
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '8px',
                      padding: '6px 10px',
                      borderRadius: 'var(--radius-sm)',
                      background: 'rgba(13, 148, 136, 0.12)',
                      border: '1px solid rgba(13, 148, 136, 0.28)'
                    }}
                  >
                    <button
                      type="button"
                      onClick={(e) => handleOpenFile(doc, e)}
                      disabled={isOpening}
                      style={{
                        background: 'none',
                        border: 'none',
                        color: '#5eead4',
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
                      title="Abrir archivo adjunto en pestaña segura"
                    >
                      {isPdf ? <FileText size={14} style={{ flexShrink: 0 }} /> : <Image size={14} style={{ flexShrink: 0 }} />}
                      <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {isOpening ? 'Generando enlace seguro...' : doc.file_name}
                      </span>
                      {doc.file_size ? (
                        <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)', flexShrink: 0 }}>
                          ({formatFileSize(doc.file_size)})
                        </span>
                      ) : null}
                      <ExternalLink size={12} style={{ flexShrink: 0 }} />
                    </button>

                    <button
                      type="button"
                      onClick={(e) => handleRemoveFile(doc, e)}
                      style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', padding: '2px', display: 'flex' }}
                      title="Quitar archivo adjunto"
                    >
                      <X size={14} />
                    </button>
                  </div>
                )}
              </div>
            );
          })
        ) : (
          <p style={{ fontSize: '0.85rem', color: 'var(--text-dim)', fontStyle: 'italic', textAlign: 'center', padding: '12px' }}>
            No hay documentos registrados para esta cita.
          </p>
        )}
      </div>

      {/* Agregar nuevo documento inline form */}
      <form onSubmit={handleAddDocument} style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
        <input
          type="text"
          placeholder="Añadir nuevo requisito o examen..."
          value={newDocName}
          onChange={(e) => setNewDocName(e.target.value)}
          className="input-field"
          style={{ padding: '8px 12px', fontSize: '0.85rem' }}
        />
        <select
          value={newDocCategory}
          onChange={(e) => setNewDocCategory(e.target.value)}
          className="input-field"
          style={{ width: '110px', padding: '8px', fontSize: '0.8rem' }}
        >
          <option value="Examen">Examen</option>
          <option value="Identificación">ID</option>
          <option value="Orden Médica">Orden</option>
          <option value="Requisito">Otro</option>
        </select>
        <button
          type="submit"
          className="btn-primary"
          disabled={loading || !newDocName.trim()}
          style={{ padding: '8px 12px', height: '36px' }}
        >
          <Plus size={16} />
        </button>
      </form>
    </div>
  );
};
