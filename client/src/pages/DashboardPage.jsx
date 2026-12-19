import React, { useState, useEffect, useMemo } from 'react';
import { useAuth } from '../context/AuthContext';
import { Navbar } from '../components/Navbar';
import { AppointmentCard } from '../components/AppointmentCard';
import { CalendarView } from '../components/CalendarView';
import { FamilyView } from '../components/FamilyView';
import { DocumentsVaultView } from '../components/DocumentsVaultView';
import { CreateAppointmentModal } from '../components/CreateAppointmentModal';
import { AppointmentDetailModal } from '../components/AppointmentDetailModal';
import { FamilyManagerModal } from '../components/FamilyManagerModal';
import { ProfileModal } from '../components/ProfileModal';
import { api } from '../services/api';
import { formatDateParts, formatHourShort, getAppointmentUrgency, getLocalTodayYmd } from '../utils/dateUtils';
import { Search, Calendar, Plus, ArrowRight, MapPin, Stethoscope } from 'lucide-react';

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

  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [createInitialDate, setCreateInitialDate] = useState('');
  const [isFamilyModalOpen, setIsFamilyModalOpen] = useState(false);
  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);
  const [selectedCitaId, setSelectedCitaId] = useState(null);
  const [vaultRefreshKey, setVaultRefreshKey] = useState(0);

  const fetchFamiliares = async () => {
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
  };

  const fetchCitas = async () => {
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
  };

  useEffect(() => {
    fetchFamiliares();
    fetchCitas();
  }, []);

  const handleFamilyUpdate = (deletedFamiliarId) => {
    if (deletedFamiliarId && String(selectedFamiliarFilter) === String(deletedFamiliarId)) {
      setSelectedFamiliarFilter('todos');
    }
    fetchFamiliares();
    fetchCitas();
  };

  const handleOpenCreate = (dateStr = '') => {
    setCreateInitialDate(dateStr);
    setIsCreateModalOpen(true);
  };

  // Citas filtradas por ámbito de paciente (base para estadísticas consistentes)
  const patientScopedCitas = useMemo(() => {
    if (selectedFamiliarFilter === 'todos') return citas;
    if (selectedFamiliarFilter === 'titular') return citas.filter((c) => !c.familiar_id);
    return citas.filter((c) => String(c.familiar_id) === String(selectedFamiliarFilter));
  }, [citas, selectedFamiliarFilter]);

  // Métricas exactas del ámbito seleccionado
  const stats = useMemo(() => {
    const pendientes = patientScopedCitas.filter((c) => c.estado === 'Pendiente').length;
    const porAgendar = patientScopedCitas.filter((c) => c.estado === 'Por agendar').length;
    const completadas = patientScopedCitas.filter((c) => c.estado === 'Completada').length;
    const adjuntos = patientScopedCitas.reduce((acc, c) => acc + (Number(c.archivos_adjuntos) || 0), 0);
    return { pendientes, porAgendar, completadas, adjuntos };
  }, [patientScopedCitas]);

  // Próxima cita destacada (Hero Card usando fecha local, sin desfase UTC tras las 7pm)
  const nextUpcomingCita = useMemo(() => {
    const todayStr = getLocalTodayYmd();
    return patientScopedCitas.find((c) => c.estado === 'Pendiente' && c.fecha && c.fecha >= todayStr) || null;
  }, [patientScopedCitas]);

  // Lista final filtrada por estado, tipo y búsqueda
  const filteredCitas = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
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
  }, [patientScopedCitas, selectedStatusFilter, selectedTypeFilter, searchQuery]);

  const navCounts = useMemo(() => ({
    agenda: citas.filter((c) => c.estado === 'Pendiente' || c.estado === 'Por agendar').length,
    familia: familiares.length,
    documentos: citas.reduce((acc, c) => acc + (Number(c.archivos_adjuntos) || 0), 0)
  }), [citas, familiares]);

  const firstName = (user?.nombre || 'Bienvenido').split(' ')[0];
  const heroDate = formatDateParts(nextUpcomingCita?.fecha);
  const heroUrgency = getAppointmentUrgency(nextUpcomingCita);

  return (
    <div className="app-shell">
      <Navbar
        activeTab={activeTab}
        onChangeTab={setActiveTab}
        onOpenCreateModal={() => handleOpenCreate('')}
        onOpenProfile={() => setIsProfileModalOpen(true)}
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
                onClick={() => handleOpenCreate('')}
                className="btn-primary"
              >
                <Plus size={16} />
                <span>Nueva cita</span>
              </button>
            </div>

            {/* Hero Próxima Cita */}
            {!loading && nextUpcomingCita && (
              <section className="hero-pass" onClick={() => setSelectedCitaId(nextUpcomingCita.id)}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', flexWrap: 'wrap', marginBottom: '12px' }}>
                  <span style={{ fontSize: '0.72rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.1em', color: '#E5B687' }}>
                    Próxima cita {heroUrgency ? `· ${heroUrgency.label}` : ''}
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

                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '0.82rem', fontWeight: 700, color: '#E5B687' }}>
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
                className="surface-card interactive"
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
                className="surface-card interactive"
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
                className="surface-card interactive"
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

            {/* Buscador + Filtros */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', marginBottom: '20px' }}>
              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                <div style={{ position: 'relative', flex: 1, minWidth: '220px' }}>
                  <Search size={16} color="var(--ink-muted)" style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)' }} />
                  <input
                    type="text"
                    placeholder="Buscar por paciente, especialidad, médico o clínica..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="input-field"
                    style={{ paddingLeft: '36px' }}
                  />
                </div>

                <select
                  value={selectedTypeFilter}
                  onChange={(e) => setSelectedTypeFilter(e.target.value)}
                  className="input-field"
                  style={{ width: 'auto', minWidth: '145px' }}
                  aria-label="Filtrar por tipo"
                >
                  <option value="Todos">Todos los tipos</option>
                  <option value="Consulta">Consultas</option>
                  <option value="Examen">Exámenes</option>
                  <option value="Control">Controles</option>
                  <option value="Procedimiento">Procedimientos</option>
                </select>
              </div>

              {/* Chips por paciente */}
              <div className="chip-row">
                <button
                  type="button"
                  onClick={() => setSelectedFamiliarFilter('todos')}
                  className={`filter-chip ${selectedFamiliarFilter === 'todos' ? 'active' : ''}`}
                >
                  Todos ({citas.length})
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedFamiliarFilter('titular')}
                  className={`filter-chip ${selectedFamiliarFilter === 'titular' ? 'active' : ''}`}
                >
                  Titular
                </button>
                {familiares.map((fam) => (
                  <button
                    key={fam.id}
                    type="button"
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
                    onClick={(c) => setSelectedCitaId(c.id)}
                  />
                ))}
              </div>
            ) : (
              <div className="surface-card" style={{ textAlign: 'center', padding: '42px 20px' }}>
                <Calendar size={32} color="var(--ink-muted)" style={{ marginBottom: '10px' }} />
                <h3 className="font-serif" style={{ fontSize: '1.12rem', fontWeight: 600, color: 'var(--ink-primary)', marginBottom: '6px' }}>
                  No hay registros en esta vista
                </h3>
                <p style={{ fontSize: '0.85rem', color: 'var(--ink-muted)', marginBottom: '18px', maxWidth: '340px', margin: '0 auto 18px' }}>
                  {searchQuery
                    ? 'Prueba con otro término o limpia los filtros.'
                    : 'Agenda una nueva consulta, examen o guarda una orden "Por agendar".'}
                </p>
                <button type="button" onClick={() => handleOpenCreate('')} className="btn-primary">
                  <Plus size={16} />
                  <span>Crear primer registro</span>
                </button>
              </div>
            )}
          </div>
        )}

        {activeTab === 'calendario' && (
          <CalendarView
            citas={citas}
            onSelectCita={(c) => setSelectedCitaId(c.id)}
            onCreateForDate={(dateStr) => handleOpenCreate(dateStr)}
          />
        )}

        {activeTab === 'familia' && (
          <FamilyView
            user={user}
            familiares={familiares}
            citas={citas}
            onOpenFamilyManager={() => setIsFamilyModalOpen(true)}
            onInspectPatientAgenda={(famId) => {
              setSelectedFamiliarFilter(famId);
              setSelectedStatusFilter('Todas');
              setActiveTab('agenda');
            }}
          />
        )}

        {activeTab === 'documentos' && (
          <DocumentsVaultView
            familiares={familiares}
            refreshKey={vaultRefreshKey}
            onOpenCita={(id) => setSelectedCitaId(id)}
          />
        )}
      </main>

      {/* Modals */}
      <CreateAppointmentModal
        isOpen={isCreateModalOpen}
        initialDate={createInitialDate}
        onClose={() => { setIsCreateModalOpen(false); setCreateInitialDate(''); }}
        onSuccess={() => { fetchCitas(); fetchFamiliares(); setVaultRefreshKey((k) => k + 1); }}
        onOpenFamilyManager={() => setIsFamilyModalOpen(true)}
      />

      <AppointmentDetailModal
        citaId={selectedCitaId}
        isOpen={!!selectedCitaId}
        onClose={() => setSelectedCitaId(null)}
        onUpdate={() => { fetchCitas(); setVaultRefreshKey((k) => k + 1); }}
      />

      <FamilyManagerModal
        isOpen={isFamilyModalOpen}
        onClose={() => setIsFamilyModalOpen(false)}
        onUpdate={handleFamilyUpdate}
      />

      <ProfileModal
        isOpen={isProfileModalOpen}
        onClose={() => setIsProfileModalOpen(false)}
      />
    </div>
  );
};
