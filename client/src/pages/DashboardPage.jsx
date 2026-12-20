import React, { useState, useEffect, useMemo, useCallback, useDeferredValue, Suspense, lazy } from 'react';
import { useAuth } from '../context/AuthContext';
import { Navbar } from '../components/Navbar';
import { AppointmentCard } from '../components/AppointmentCard';
import { api } from '../services/api';
import { formatDateParts, formatHourShort, getAppointmentUrgency, getLocalTodayYmd } from '../utils/dateUtils';
import { Search, Calendar, Plus, ArrowRight, MapPin, Stethoscope, Pill, X } from 'lucide-react';

const CalendarView = lazy(() => import('../components/CalendarView').then((m) => ({ default: m.CalendarView })));
const FamilyView = lazy(() => import('../components/FamilyView').then((m) => ({ default: m.FamilyView })));
const DocumentsVaultView = lazy(() => import('../components/DocumentsVaultView').then((m) => ({ default: m.DocumentsVaultView })));
const CreateAppointmentModal = lazy(() => import('../components/CreateAppointmentModal').then((m) => ({ default: m.CreateAppointmentModal })));
const AppointmentDetailModal = lazy(() => import('../components/AppointmentDetailModal').then((m) => ({ default: m.AppointmentDetailModal })));
const FamilyManagerModal = lazy(() => import('../components/FamilyManagerModal').then((m) => ({ default: m.FamilyManagerModal })));
const ProfileModal = lazy(() => import('../components/ProfileModal').then((m) => ({ default: m.ProfileModal })));

const isActiveEstado = (estado) => estado === 'Pendiente' || estado === 'Por agendar';

const sortCitas = (list) =>
  [...list].sort((a, b) => {
    const aActive = isActiveEstado(a.estado);
    const bActive = isActiveEstado(b.estado);
    if (aActive !== bActive) return aActive ? -1 : 1;
    const aEmpty = !a.fecha;
    const bEmpty = !b.fecha;
    if (aEmpty !== bEmpty) return aEmpty ? 1 : -1;
    const dateCmp = String(a.fecha || '').localeCompare(String(b.fecha || ''));
    if (dateCmp !== 0) return aActive ? dateCmp : -dateCmp;
    return String(a.hora || '').localeCompare(String(b.hora || ''));
  });

const normalizeCitaSummary = (cita) => {
  const docs = Array.isArray(cita.documentos) ? cita.documentos : null;
  return {
    ...cita,
    tipo: cita.tipo || 'Consulta',
    total_documentos: docs ? docs.length : Number(cita.total_documentos) || 0,
    documentos_completados: docs
      ? docs.filter((d) => Number(d.completado) === 1).length
      : Number(cita.documentos_completados) || 0,
    archivos_adjuntos: docs
      ? docs.filter((d) => Boolean(d.file_name || d.file_path)).length
      : Number(cita.archivos_adjuntos) || 0
  };
};

const ViewFallback = () => (
  <div className="cards-grid two-col">
    <div className="skeleton" style={{ height: '132px' }} />
    <div className="skeleton" style={{ height: '132px' }} />
  </div>
);

export const DashboardPage = () => {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState('agenda');
  const [citas, setCitas] = useState([]);
  const [familiares, setFamiliares] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [selectedStatusFilter, setSelectedStatusFilter] = useState('Activas');
  const [selectedTypeFilter, setSelectedTypeFilter] = useState('Todos');
  const [selectedFamiliarFilter, setSelectedFamiliarFilter] = useState('todos');
  const [searchQuery, setSearchQuery] = useState('');
  const deferredSearchQuery = useDeferredValue(searchQuery);

  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [createInitialDate, setCreateInitialDate] = useState('');
  const [isFamilyModalOpen, setIsFamilyModalOpen] = useState(false);
  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);
  const [selectedCitaId, setSelectedCitaId] = useState(null);
  const [vaultRefreshKey, setVaultRefreshKey] = useState(0);
  const [cachedVault, setCachedVault] = useState(null);

  const fetchFamiliares = useCallback(async () => {
    try {
      const res = await api.get('/familiares');
      if (res.success && res.familiares) {
        setFamiliares(res.familiares);
        setSelectedFamiliarFilter((current) => {
          if (current === 'todos' || current === 'titular') return current;
          return res.familiares.some((f) => String(f.id) === String(current)) ? current : 'todos';
        });
      }
    } catch (e) {
      console.error('Error fetching familiares:', e);
    }
  }, []);

  const fetchCitas = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.get('/citas');
      if (res.success && res.citas) {
        setCitas(res.citas);
      }
    } catch (err) {
      setError(err.message || 'Error al cargar tus citas.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchFamiliares();
    fetchCitas();
  }, [fetchFamiliares, fetchCitas]);

  const handleFamilyUpdate = useCallback((change) => {
    if (!change) {
      fetchFamiliares();
      fetchCitas();
      return;
    }

    if (change.type === 'created' && change.familiar) {
      setFamiliares((prev) => [...prev, change.familiar]);
    } else if (change.type === 'updated' && change.familiar) {
      const fam = change.familiar;
      setFamiliares((prev) => prev.map((f) => (f.id === fam.id ? fam : f)));
      setCitas((prev) =>
        prev.map((c) =>
          String(c.familiar_id) === String(fam.id)
            ? {
                ...c,
                familiar_nombre: fam.nombre,
                familiar_parentesco: fam.parentesco,
                familiar_color: fam.color_tag
              }
            : c
        )
      );
      setVaultRefreshKey((k) => k + 1);
    } else if (change.type === 'deleted' && change.familiarId) {
      const delId = String(change.familiarId);
      setFamiliares((prev) => prev.filter((f) => String(f.id) !== delId));
      setSelectedFamiliarFilter((current) => (String(current) === delId ? 'todos' : current));
      setCitas((prev) =>
        prev.map((c) =>
          String(c.familiar_id) === delId
            ? {
                ...c,
                familiar_id: null,
                familiar_nombre: null,
                familiar_parentesco: null,
                familiar_color: null
              }
            : c
        )
      );
      setVaultRefreshKey((k) => k + 1);
    }
  }, [fetchFamiliares, fetchCitas]);

  const handleCreateSuccess = useCallback((createdCita) => {
    if (createdCita) {
      const normalized = normalizeCitaSummary(createdCita);
      setCitas((prev) => sortCitas([...prev, normalized]));
    } else {
      fetchCitas();
    }
  }, [fetchCitas]);

  const handleAppointmentUpdate = useCallback((change) => {
    if (!change) {
      fetchCitas();
      setVaultRefreshKey((k) => k + 1);
      return;
    }

    if (change.type === 'cita_updated' && change.cita) {
      const normalized = normalizeCitaSummary(change.cita);
      setCitas((prev) => sortCitas(prev.map((c) => (c.id === normalized.id ? normalized : c))));
      if (normalized.archivos_adjuntos > 0) {
        setVaultRefreshKey((k) => k + 1);
      }
    } else if (change.type === 'cita_docs_updated' && change.citaId) {
      setCitas((prev) =>
        prev.map((c) => (c.id === change.citaId ? { ...c, ...change.counts } : c))
      );
      if (change.vaultChanged) {
        setVaultRefreshKey((k) => k + 1);
      }
    } else if (change.type === 'cita_deleted' && change.citaId) {
      setCitas((prev) => prev.filter((c) => c.id !== change.citaId));
      if (change.vaultChanged) {
        setVaultRefreshKey((k) => k + 1);
      }
    }
  }, [fetchCitas]);

  const handleOpenCreate = useCallback((dateStr = '') => {
    setCreateInitialDate(dateStr);
    setIsCreateModalOpen(true);
  }, []);

  const handleOpenCreateDefault = useCallback(() => {
    handleOpenCreate('');
  }, [handleOpenCreate]);

  const handleCloseCreate = useCallback(() => {
    setIsCreateModalOpen(false);
    setCreateInitialDate('');
  }, []);

  const handleSelectCita = useCallback((cita) => {
    setSelectedCitaId(cita.id);
  }, []);

  const handleOpenCitaById = useCallback((id) => {
    setSelectedCitaId(id);
  }, []);

  const handleCloseDetail = useCallback(() => {
    setSelectedCitaId(null);
  }, []);

  const handleOpenFamilyManager = useCallback(() => {
    setIsFamilyModalOpen(true);
  }, []);

  const handleCloseFamilyManager = useCallback(() => {
    setIsFamilyModalOpen(false);
  }, []);

  const handleOpenProfile = useCallback(() => {
    setIsProfileModalOpen(true);
  }, []);

  const handleCloseProfile = useCallback(() => {
    setIsProfileModalOpen(false);
  }, []);

  const handleInspectPatientAgenda = useCallback((famId) => {
    setSelectedFamiliarFilter(famId);
    setSelectedStatusFilter('Todas');
    setActiveTab('agenda');
  }, []);

  // Citas filtradas por ámbito de paciente (base para estadísticas consistentes)
  const patientScopedCitas = useMemo(() => {
    if (selectedFamiliarFilter === 'todos') return citas;
    if (selectedFamiliarFilter === 'titular') return citas.filter((c) => !c.familiar_id);
    return citas.filter((c) => String(c.familiar_id) === String(selectedFamiliarFilter));
  }, [citas, selectedFamiliarFilter]);

  // Métricas exactas del ámbito seleccionado en un solo recorrido
  const stats = useMemo(() => {
    let pendientes = 0;
    let porAgendar = 0;
    let completadas = 0;
    let adjuntos = 0;
    let medicamentosPendientes = 0;
    for (const c of patientScopedCitas) {
      if (c.estado === 'Pendiente') pendientes += 1;
      else if (c.estado === 'Por agendar') porAgendar += 1;
      else if (c.estado === 'Completada') completadas += 1;
      adjuntos += Number(c.archivos_adjuntos) || 0;
      if (c.tipo === 'Medicamento' && (c.estado === 'Pendiente' || c.estado === 'Por agendar')) {
        medicamentosPendientes += 1;
      }
    }
    return { pendientes, porAgendar, completadas, adjuntos, medicamentosPendientes };
  }, [patientScopedCitas]);

  // Próxima cita destacada (Hero Card usando fecha local, sin desfase UTC tras las 7pm)
  const nextUpcomingCita = useMemo(() => {
    const todayStr = getLocalTodayYmd();
    return patientScopedCitas.find((c) => c.estado === 'Pendiente' && c.fecha && c.fecha >= todayStr) || null;
  }, [patientScopedCitas]);

  // Lista final filtrada por estado, tipo y búsqueda diferida
  const filteredCitas = useMemo(() => {
    const q = deferredSearchQuery.trim().toLowerCase();
    return patientScopedCitas.filter((c) => {
      if (selectedStatusFilter === 'Activas' && c.estado !== 'Pendiente' && c.estado !== 'Por agendar') return false;
      if (selectedStatusFilter === 'Pendiente' && c.estado !== 'Pendiente') return false;
      if (selectedStatusFilter === 'Por agendar' && c.estado !== 'Por agendar') return false;
      if (selectedStatusFilter === 'Completada' && c.estado !== 'Completada') return false;
      if (selectedStatusFilter === 'Cancelada' && c.estado !== 'Cancelada') return false;

      if (selectedTypeFilter !== 'Todos' && (c.tipo || 'Consulta') !== selectedTypeFilter) return false;

      if (!q) return true;
      return (
        (c.titulo || '').toLowerCase().includes(q) ||
        (c.doctor || '').toLowerCase().includes(q) ||
        (c.especialidad || '').toLowerCase().includes(q) ||
        (c.lugar || '').toLowerCase().includes(q) ||
        (c.familiar_nombre || '').toLowerCase().includes(q)
      );
    });
  }, [patientScopedCitas, selectedStatusFilter, selectedTypeFilter, deferredSearchQuery]);

  const navCounts = useMemo(() => {
    let agenda = 0;
    let documentos = 0;
    for (const c of citas) {
      if (c.estado === 'Pendiente' || c.estado === 'Por agendar') agenda += 1;
      documentos += Number(c.archivos_adjuntos) || 0;
    }
    return { agenda, familia: familiares.length, documentos };
  }, [citas, familiares]);

  const firstName = (user?.nombre || 'Bienvenido').split(' ')[0];
  const heroDate = useMemo(() => formatDateParts(nextUpcomingCita?.fecha), [nextUpcomingCita?.fecha]);
  const heroUrgency = useMemo(() => getAppointmentUrgency(nextUpcomingCita), [nextUpcomingCita]);
  const hasActiveFilters =
    selectedStatusFilter !== 'Todas' ||
    selectedTypeFilter !== 'Todos' ||
    selectedFamiliarFilter !== 'todos' ||
    searchQuery.trim() !== '';

  const handleResetFilters = useCallback(() => {
    setSelectedStatusFilter('Todas');
    setSelectedTypeFilter('Todos');
    setSelectedFamiliarFilter('todos');
    setSearchQuery('');
  }, []);

  return (
    <div className="app-shell">
      <Navbar
        activeTab={activeTab}
        onChangeTab={setActiveTab}
        onOpenCreateModal={handleOpenCreateDefault}
        onOpenProfile={handleOpenProfile}
        counts={navCounts}
      />

      <main className="app-main">
        {activeTab === 'agenda' && (
          <div>
            {/* Cabecera editorial */}
            <div className="page-header">
              <div>
                <h1 className="page-title">Hola, {firstName}</h1>
                <p className="page-subtitle">
                  Resumen clínico y agenda de tu núcleo familiar.
                </p>
              </div>
              <button
                type="button"
                onClick={handleOpenCreateDefault}
                className="btn-primary"
              >
                <Plus size={16} />
                <span>Nuevo registro</span>
              </button>
            </div>

            {/* Hero Próxima Cita */}
            {!loading && nextUpcomingCita && (
              <section
                role="button"
                tabIndex={0}
                aria-label={`${nextUpcomingCita.tipo === 'Medicamento' ? 'Próxima entrega' : 'Próxima cita'}: ${nextUpcomingCita.titulo}${heroDate ? `, ${heroDate.full}` : ''}`}
                className="hero-pass"
                onClick={() => setSelectedCitaId(nextUpcomingCita.id)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setSelectedCitaId(nextUpcomingCita.id);
                  }
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', flexWrap: 'wrap', marginBottom: '12px' }}>
                  <span style={{ fontSize: '0.72rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.1em', color: '#F2CFA8' }}>
                    {nextUpcomingCita.tipo === 'Medicamento' ? 'Próxima entrega' : 'Próxima cita'} {heroUrgency ? `· ${heroUrgency.label}` : ''}
                  </span>
                  <span style={{ fontSize: '0.76rem', fontWeight: 600, padding: '3px 10px', borderRadius: '999px', backgroundColor: 'rgba(247,245,240,0.14)' }}>
                    {nextUpcomingCita.familiar_nombre
                      ? `${nextUpcomingCita.familiar_nombre} (${nextUpcomingCita.familiar_parentesco})`
                      : 'Titular'}
                  </span>
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', gap: '16px', flexWrap: 'wrap' }}>
                  <div>
                    <h2 className="font-serif" style={{ fontSize: '1.45rem', fontWeight: 600, lineHeight: 1.2, marginBottom: '8px' }}>
                      {nextUpcomingCita.titulo}
                    </h2>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '14px', fontSize: '0.84rem', color: 'rgba(247,245,240,0.85)' }}>
                      {heroDate && (
                        <span className="tabular-nums" style={{ fontWeight: 700 }}>
                          {heroDate.full}{nextUpcomingCita.hora ? ` · ${formatHourShort(nextUpcomingCita.hora)}` : ''}
                        </span>
                      )}
                      {nextUpcomingCita.doctor && (
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                          <Stethoscope size={14} />
                          <span>{nextUpcomingCita.doctor}</span>
                        </span>
                      )}
                      {nextUpcomingCita.lugar && (
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                          <MapPin size={14} />
                          <span>{nextUpcomingCita.lugar}</span>
                        </span>
                      )}
                    </div>
                  </div>

                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '0.82rem', fontWeight: 700, color: '#F2CFA8' }}>
                    <span>Ver requisitos</span>
                    <ArrowRight size={15} />
                  </span>
                </div>
              </section>
            )}

            {/* Métricas limpias */}
            <div className="stats-grid" style={{ marginBottom: '20px' }}>
              <button
                type="button"
                className={`surface-card interactive ${selectedStatusFilter === 'Pendiente' ? 'stat-card-active' : ''}`}
                aria-pressed={selectedStatusFilter === 'Pendiente'}
                onClick={() => setSelectedStatusFilter('Pendiente')}
                style={{ padding: '14px', textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}
              >
                <span style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--ink-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                  Programadas
                </span>
                <div className="font-serif tabular-nums" style={{ fontSize: '1.6rem', fontWeight: 700, color: 'var(--ink-primary)', marginTop: '2px' }}>
                  {stats.pendientes}
                </div>
              </button>

              <button
                type="button"
                className={`surface-card interactive ${selectedStatusFilter === 'Por agendar' ? 'stat-card-active' : ''}`}
                aria-pressed={selectedStatusFilter === 'Por agendar'}
                onClick={() => setSelectedStatusFilter('Por agendar')}
                style={{ padding: '14px', textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}
              >
                <span style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--ink-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                  Por agendar
                </span>
                <div className="font-serif tabular-nums" style={{ fontSize: '1.6rem', fontWeight: 700, color: 'var(--status-unscheduled)', marginTop: '2px' }}>
                  {stats.porAgendar}
                </div>
              </button>

              <button
                type="button"
                className={`surface-card interactive ${selectedStatusFilter === 'Completada' ? 'stat-card-active' : ''}`}
                aria-pressed={selectedStatusFilter === 'Completada'}
                onClick={() => setSelectedStatusFilter('Completada')}
                style={{ padding: '14px', textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}
              >
                <span style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--ink-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                  Realizadas
                </span>
                <div className="font-serif tabular-nums" style={{ fontSize: '1.6rem', fontWeight: 700, color: 'var(--status-completed)', marginTop: '2px' }}>
                  {stats.completadas}
                </div>
              </button>

              <button
                type="button"
                className="surface-card interactive"
                onClick={() => setActiveTab('documentos')}
                style={{ padding: '14px', textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}
              >
                <span style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--ink-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                  Archivos PDF/Foto
                </span>
                <div className="font-serif tabular-nums" style={{ fontSize: '1.6rem', fontWeight: 700, color: 'var(--brand-ink)', marginTop: '2px' }}>
                  {stats.adjuntos}
                </div>
              </button>
            </div>

            {/* Alerta rápida de medicamentos pendientes de entrega */}
            {!loading && stats.medicamentosPendientes > 0 && (
              <div
                className="surface-card"
                style={{
                  marginBottom: '18px',
                  padding: '12px 16px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '12px',
                  flexWrap: 'wrap',
                  backgroundColor: 'var(--accent-warm-soft)',
                  borderColor: 'var(--accent-warm)'
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', color: 'var(--accent-warm-ink)', fontSize: '0.86rem', fontWeight: 700 }}>
                  <Pill size={17} style={{ flexShrink: 0 }} />
                  <span>
                    {stats.medicamentosPendientes === 1
                      ? 'Tienes 1 medicamento pendiente de entrega'
                      : `Tienes ${stats.medicamentosPendientes} medicamentos pendientes de entrega`}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    if (selectedTypeFilter === 'Medicamento') {
                      setSelectedTypeFilter('Todos');
                    } else {
                      setSelectedTypeFilter('Medicamento');
                      setSelectedStatusFilter('Activas');
                    }
                  }}
                  className="btn-secondary"
                  style={{ padding: '5px 12px', fontSize: '0.78rem' }}
                >
                  {selectedTypeFilter === 'Medicamento' ? 'Mostrar todos' : 'Ver medicamentos'}
                </button>
              </div>
            )}

            {/* Buscador + Filtros */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', marginBottom: '20px' }}>
              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                <div style={{ position: 'relative', flex: 1, minWidth: '220px' }}>
                  <Search size={16} color="var(--ink-muted)" style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)' }} />
                  <input
                    type="text"
                    aria-label="Buscar citas, medicamentos, médicos o clínicas"
                    placeholder="Buscar por paciente, especialidad, médico o clínica..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="input-field"
                    style={{ paddingLeft: '36px', paddingRight: searchQuery ? '36px' : undefined }}
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery('')}
                      aria-label="Limpiar búsqueda"
                      className="btn-ghost"
                      style={{ position: 'absolute', right: '2px', top: '50%', transform: 'translateY(-50%)', minWidth: '36px', minHeight: '36px', padding: '6px' }}
                    >
                      <X size={15} />
                    </button>
                  )}
                </div>

                <select
                  value={selectedTypeFilter}
                  onChange={(e) => setSelectedTypeFilter(e.target.value)}
                  className="input-field"
                  style={{ flex: '1 1 145px', maxWidth: '220px' }}
                  aria-label="Filtrar por tipo"
                >
                  <option value="Todos">Todos los tipos</option>
                  <option value="Consulta">Consultas</option>
                  <option value="Examen">Exámenes</option>
                  <option value="Control">Controles</option>
                  <option value="Procedimiento">Procedimientos</option>
                  <option value="Medicamento">Medicamentos</option>
                </select>
              </div>

              {/* Chips por paciente */}
              <div className="chip-row">
                <button
                  type="button"
                  aria-pressed={selectedFamiliarFilter === 'todos'}
                  onClick={() => setSelectedFamiliarFilter('todos')}
                  className={`filter-chip ${selectedFamiliarFilter === 'todos' ? 'active' : ''}`}
                >
                  Todos ({citas.length})
                </button>
                <button
                  type="button"
                  aria-pressed={selectedFamiliarFilter === 'titular'}
                  onClick={() => setSelectedFamiliarFilter('titular')}
                  className={`filter-chip ${selectedFamiliarFilter === 'titular' ? 'active' : ''}`}
                >
                  Titular
                </button>
                {familiares.map((fam) => (
                  <button
                    key={fam.id}
                    type="button"
                    aria-pressed={selectedFamiliarFilter === String(fam.id)}
                    onClick={() => setSelectedFamiliarFilter(String(fam.id))}
                    className={`filter-chip ${selectedFamiliarFilter === String(fam.id) ? 'active' : ''}`}
                  >
                    <span style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: fam.color_tag || 'var(--brand)' }} />
                    <span>{fam.nombre} · {fam.parentesco}</span>
                  </button>
                ))}
              </div>

              {/* Pestañas por estado */}
              <div className="chip-row">
                {[
                  { id: 'Activas', label: 'Activas' },
                  { id: 'Pendiente', label: 'Programadas' },
                  { id: 'Por agendar', label: 'Por agendar' },
                  { id: 'Completada', label: 'Historial (Realizadas)' },
                  { id: 'Todas', label: 'Todas' },
                  { id: 'Cancelada', label: 'Canceladas' }
                ].map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    aria-pressed={selectedStatusFilter === tab.id}
                    onClick={() => setSelectedStatusFilter(tab.id)}
                    style={{
                      padding: '6px 12px',
                      borderRadius: 'var(--radius-xs)',
                      border: 'none',
                      backgroundColor: selectedStatusFilter === tab.id ? 'var(--brand-soft)' : 'transparent',
                      color: selectedStatusFilter === tab.id ? 'var(--brand-ink)' : 'var(--ink-muted)',
                      fontSize: '0.82rem',
                      fontWeight: 700,
                      whiteSpace: 'nowrap',
                      cursor: 'pointer'
                    }}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Lista de Citas */}
            <h2 className="sr-only">Listado de registros médicos</h2>
            {loading ? (
              <div className="cards-grid">
                <div className="skeleton" style={{ height: '132px' }} />
                <div className="skeleton" style={{ height: '132px' }} />
              </div>
            ) : error ? (
              <div className="surface-card" style={{ textAlign: 'center', padding: '28px 20px' }}>
                <p style={{ color: 'var(--status-cancelled)', fontWeight: 600, marginBottom: '12px' }}>{error}</p>
                <button type="button" onClick={fetchCitas} className="btn-secondary">
                  Reintentar
                </button>
              </div>
            ) : filteredCitas.length > 0 ? (
              <div className="cards-grid">
                {filteredCitas.map((cita) => (
                  <AppointmentCard
                    key={cita.id}
                    cita={cita}
                    onClick={handleSelectCita}
                  />
                ))}
              </div>
            ) : (
              <div className="surface-card" style={{ textAlign: 'center', padding: '42px 20px' }}>
                <Calendar size={32} color="var(--ink-muted)" style={{ marginBottom: '10px' }} />
                <h3 className="font-serif" style={{ fontSize: '1.12rem', fontWeight: 600, color: 'var(--ink-primary)', marginBottom: '6px' }}>
                  {citas.length > 0 && hasActiveFilters ? 'Sin resultados para estos filtros' : 'No hay registros en esta vista'}
                </h3>
                <p style={{ fontSize: '0.85rem', color: 'var(--ink-muted)', marginBottom: '18px', maxWidth: '360px', margin: '0 auto 18px' }}>
                  {citas.length > 0 && hasActiveFilters
                    ? 'Prueba limpiando los filtros para ver todo tu historial clínico y medicamentos.'
                    : 'Agenda una nueva consulta, examen, medicamento o guarda una orden "Por agendar".'}
                </p>
                <div style={{ display: 'flex', gap: '10px', justifyContent: 'center', flexWrap: 'wrap' }}>
                  {citas.length > 0 && hasActiveFilters && (
                    <button type="button" onClick={handleResetFilters} className="btn-secondary">
                      Limpiar filtros
                    </button>
                  )}
                  <button type="button" onClick={handleOpenCreateDefault} className="btn-primary">
                    <Plus size={16} />
                    <span>{citas.length > 0 ? 'Nuevo registro' : 'Crear primer registro'}</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {activeTab === 'calendario' && (
          <Suspense fallback={<ViewFallback />}>
            <CalendarView
              citas={citas}
              onSelectCita={handleSelectCita}
              onCreateForDate={handleOpenCreate}
            />
          </Suspense>
        )}

        {activeTab === 'familia' && (
          <Suspense fallback={<ViewFallback />}>
            <FamilyView
              user={user}
              familiares={familiares}
              citas={citas}
              onOpenFamilyManager={handleOpenFamilyManager}
              onInspectPatientAgenda={handleInspectPatientAgenda}
            />
          </Suspense>
        )}

        {activeTab === 'documentos' && (
          <Suspense fallback={<ViewFallback />}>
            <DocumentsVaultView
              familiares={familiares}
              refreshKey={vaultRefreshKey}
              cachedVault={cachedVault}
              onCacheVault={setCachedVault}
              onOpenCita={handleOpenCitaById}
            />
          </Suspense>
        )}
      </main>

      {/* Modals montados bajo demanda con code-splitting */}
      {isCreateModalOpen && (
        <Suspense fallback={null}>
          <CreateAppointmentModal
            isOpen={isCreateModalOpen}
            initialDate={createInitialDate}
            familiares={familiares}
            onClose={handleCloseCreate}
            onSuccess={handleCreateSuccess}
            onOpenFamilyManager={handleOpenFamilyManager}
          />
        </Suspense>
      )}

      {Boolean(selectedCitaId) && (
        <Suspense fallback={null}>
          <AppointmentDetailModal
            citaId={selectedCitaId}
            isOpen={Boolean(selectedCitaId)}
            familiares={familiares}
            onClose={handleCloseDetail}
            onUpdate={handleAppointmentUpdate}
          />
        </Suspense>
      )}

      {isFamilyModalOpen && (
        <Suspense fallback={null}>
          <FamilyManagerModal
            isOpen={isFamilyModalOpen}
            familiares={familiares}
            onClose={handleCloseFamilyManager}
            onUpdate={handleFamilyUpdate}
          />
        </Suspense>
      )}

      {isProfileModalOpen && (
        <Suspense fallback={null}>
          <ProfileModal
            isOpen={isProfileModalOpen}
            refreshKey={vaultRefreshKey}
            onClose={handleCloseProfile}
          />
        </Suspense>
      )}
    </div>
  );
};
