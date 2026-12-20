import React, { useState, useEffect, useMemo, useDeferredValue, useRef } from 'react';
import { FileText, Image, ExternalLink, Search, FolderLock, ArrowUpRight, X } from 'lucide-react';
import { api } from '../services/api';
import { useToast } from '../context/ToastContext';
import { formatFileSize } from '../utils/formatters';
import { StorageUsageCard } from './StorageUsageCard';

export const DocumentsVaultView = ({
  familiares,
  refreshKey = 0,
  cachedVault = null,
  onCacheVault = null,
  onOpenCita
}) => {
  const { showToast } = useToast();
  const hasFreshCache = cachedVault && cachedVault.key === refreshKey;
  const [docs, setDocs] = useState(() => (hasFreshCache ? cachedVault.docs : []));
  const [loading, setLoading] = useState(!hasFreshCache);
  const [loadError, setLoadError] = useState(null);
  const [retryCount, setRetryCount] = useState(0);
  const [patientFilter, setPatientFilter] = useState('todos');
  const [search, setSearch] = useState('');
  const deferredSearch = useDeferredValue(search);
  const [openingId, setOpeningId] = useState(null);

  useEffect(() => {
    if (patientFilter === 'todos' || patientFilter === 'titular') return;
    const exists = familiares.some((f) => String(f.id) === String(patientFilter));
    if (!exists) {
      setPatientFilter('todos');
    }
  }, [familiares, patientFilter]);

  const cachedVaultRef = useRef(cachedVault);
  cachedVaultRef.current = cachedVault;

  useEffect(() => {
    const currentCache = cachedVaultRef.current;
    if (retryCount === 0 && currentCache && currentCache.key === refreshKey) {
      setDocs(currentCache.docs);
      setLoading(false);
      setLoadError(null);
      return;
    }

    const controller = new AbortController();
    let cancelled = false;

    const fetchVault = async () => {
      setLoading(true);
      setLoadError(null);
      try {
        const res = await api.get('/documentos', { signal: controller.signal });
        if (!cancelled && res.success && res.documentos) {
          setDocs(res.documentos);
          if (onCacheVault) onCacheVault({ key: refreshKey, docs: res.documentos });
          if (retryCount !== 0) setRetryCount(0);
        }
      } catch (err) {
        if (!cancelled && err?.name !== 'AbortError') {
          const msg = err.message || 'No se pudo cargar la bóveda de documentos.';
          setLoadError(msg);
          showToast(msg, 'error');
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    fetchVault();

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [refreshKey, retryCount, onCacheVault, showToast]);

  const filteredDocs = useMemo(() => {
    const q = deferredSearch.trim().toLowerCase();
    return docs.filter((d) => {
      if (patientFilter === 'titular' && d.familiar_id) return false;
      if (patientFilter !== 'todos' && patientFilter !== 'titular' && String(d.familiar_id) !== String(patientFilter)) {
        return false;
      }
      if (!q) return true;
      return (
        (d.nombre || '').toLowerCase().includes(q) ||
        (d.file_name || '').toLowerCase().includes(q) ||
        (d.cita_titulo || '').toLowerCase().includes(q) ||
        (d.categoria || '').toLowerCase().includes(q) ||
        (d.familiar_nombre || '').toLowerCase().includes(q)
      );
    });
  }, [docs, patientFilter, deferredSearch]);

  const hasActiveFilter = patientFilter !== 'todos' || search.trim() !== '';

  const handleOpen = async (docId) => {
    setOpeningId(docId);
    try {
      await api.openProtectedFile(docId);
    } catch (err) {
      showToast(err.message || 'No se pudo abrir el archivo.', 'error');
    } finally {
      setOpeningId(null);
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Bóveda de documentos</h1>
          <p className="page-subtitle">
            Todas tus órdenes médicas, historias clínicas y resultados privados listos para consulta.
          </p>
        </div>
      </div>

      {/* Monitor de espacio ocupado (cuota gratuita) */}
      <StorageUsageCard refreshKey={refreshKey} />

      {/* Buscador y filtro por familiar */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', marginBottom: '20px' }}>
        <div style={{ position: 'relative' }}>
          <Search size={16} color="var(--ink-muted)" style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)' }} />
          <input
            type="text"
            aria-label="Buscar documentos en la bóveda"
            placeholder="Buscar orden, historia clínica, examen o nombre de archivo..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="input-field"
            style={{ paddingLeft: '36px', paddingRight: search ? '36px' : undefined }}
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              aria-label="Limpiar búsqueda"
              className="btn-ghost"
              style={{ position: 'absolute', right: '2px', top: '50%', transform: 'translateY(-50%)', minWidth: '36px', minHeight: '36px', padding: '6px' }}
            >
              <X size={15} />
            </button>
          )}
        </div>

        <div className="chip-row">
          <button
            type="button"
            aria-pressed={patientFilter === 'todos'}
            onClick={() => setPatientFilter('todos')}
            className={`filter-chip ${patientFilter === 'todos' ? 'active' : ''}`}
          >
            Todos
          </button>
          <button
            type="button"
            aria-pressed={patientFilter === 'titular'}
            onClick={() => setPatientFilter('titular')}
            className={`filter-chip ${patientFilter === 'titular' ? 'active' : ''}`}
          >
            Titular
          </button>
          {familiares.map((fam) => (
            <button
              key={fam.id}
              type="button"
              aria-pressed={patientFilter === String(fam.id)}
              onClick={() => setPatientFilter(String(fam.id))}
              className={`filter-chip ${patientFilter === String(fam.id) ? 'active' : ''}`}
            >
              <span style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: fam.color_tag || 'var(--brand)' }} />
              <span>{fam.nombre} · {fam.parentesco}</span>
            </button>
          ))}
        </div>
      </div>

      <h2 className="sr-only">Archivos guardados</h2>
      {loading ? (
        <div className="cards-grid two-col">
          <div className="skeleton" style={{ height: '130px' }} />
          <div className="skeleton" style={{ height: '130px' }} />
        </div>
      ) : loadError ? (
        <div role="alert" className="surface-card" style={{ padding: '32px 20px', textAlign: 'center' }}>
          <p style={{ color: 'var(--status-cancelled)', fontWeight: 600, marginBottom: '12px' }}>{loadError}</p>
          <button type="button" onClick={() => setRetryCount((c) => c + 1)} className="btn-secondary">
            Reintentar
          </button>
        </div>
      ) : filteredDocs.length > 0 ? (
        <div className="cards-grid two-col">
          {filteredDocs.map((doc) => {
            const isPdf = doc.file_mime === 'application/pdf';
            return (
              <div key={doc.id} className="surface-card" style={{ padding: '16px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
                <div style={{ display: 'flex', alignItems: 'flex-start', gap: '12px' }}>
                  <div style={{
                    width: '40px',
                    height: '40px',
                    borderRadius: '10px',
                    backgroundColor: isPdf ? 'var(--accent-warm-soft)' : 'var(--brand-soft)',
                    color: isPdf ? 'var(--accent-warm-ink)' : 'var(--brand-ink)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0
                  }}>
                    {isPdf ? <FileText size={20} /> : <Image size={20} />}
                  </div>

                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap', marginBottom: '4px' }}>
                      <span className="pill pill-tipo">{doc.categoria}</span>
                      <span style={{ fontSize: '0.73rem', fontWeight: 600, color: 'var(--ink-muted)' }}>
                        {doc.familiar_nombre ? `${doc.familiar_nombre} · ${doc.familiar_parentesco}` : 'Titular'}
                      </span>
                    </div>

                    <h3 style={{ fontSize: '0.94rem', fontWeight: 700, color: 'var(--ink-primary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {doc.nombre}
                    </h3>
                    <p style={{ fontSize: '0.78rem', color: 'var(--ink-muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {doc.file_name} {doc.file_size ? `· ${formatFileSize(doc.file_size)}` : ''}
                    </p>
                  </div>
                </div>

                <div style={{ fontSize: '0.78rem', color: 'var(--ink-secondary)', padding: '8px 10px', backgroundColor: 'var(--bg-canvas)', borderRadius: 'var(--radius-xs)' }}>
                  Cita: <strong>{doc.cita_titulo}</strong> {doc.cita_fecha ? `(${doc.cita_fecha})` : ''}
                </div>

                <div style={{ display: 'flex', gap: '8px' }}>
                  <button
                    type="button"
                    onClick={() => handleOpen(doc.id)}
                    disabled={openingId === doc.id}
                    className="btn-primary"
                    style={{ flex: 1, padding: '8px 12px', fontSize: '0.82rem' }}
                  >
                    <ExternalLink size={14} />
                    <span>{openingId === doc.id ? 'Abriendo...' : 'Abrir archivo'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenCita(doc.cita_id)}
                    className="btn-secondary"
                    style={{ padding: '8px 12px', fontSize: '0.82rem' }}
                    title="Ver cita asociada"
                  >
                    <span>Cita</span>
                    <ArrowUpRight size={14} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="surface-card" style={{ padding: '38px 20px', textAlign: 'center' }}>
          <FolderLock size={30} color="var(--ink-muted)" style={{ marginBottom: '10px' }} />
          <h3 className="font-serif" style={{ fontSize: '1.08rem', fontWeight: 600, color: 'var(--ink-primary)', marginBottom: '4px' }}>
            {hasActiveFilter && docs.length > 0 ? 'Sin resultados para estos filtros' : 'Sin archivos adjuntos todavía'}
          </h3>
          <p style={{ fontSize: '0.84rem', color: 'var(--ink-muted)', maxWidth: '360px', margin: '0 auto 14px' }}>
            {hasActiveFilter && docs.length > 0
              ? 'Prueba con otro término de búsqueda o limpia los filtros activos.'
              : 'Cuando adjuntes órdenes médicas, historias clínicas o resultados (PDF o foto) dentro de cualquier cita, aparecerán organizados aquí.'}
          </p>
          {hasActiveFilter && docs.length > 0 && (
            <button
              type="button"
              onClick={() => { setSearch(''); setPatientFilter('todos'); }}
              className="btn-secondary"
            >
              Limpiar filtros
            </button>
          )}
        </div>
      )}
    </div>
  );
};
