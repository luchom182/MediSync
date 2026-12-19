import React, { useState, useEffect } from 'react';
import { Database, HardDrive, AlertTriangle } from 'lucide-react';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';

const STATUS_COLORS = {
  ok: 'var(--brand)',
  warning: 'var(--status-pending)',
  critical: 'var(--status-cancelled)'
};

const CLIENT_CACHE_TTL_MS = 60 * 1000;
let clientUsageCache = null;

export const clearClientUsageCache = () => {
  clientUsageCache = null;
};

const UsageBar = ({ label, icon: Icon, usedMB, limitMB, percent, status, detail }) => {
  const barColor = STATUS_COLORS[status] || STATUS_COLORS.ok;
  const clamped = Math.max(0, Math.min(100, Number(percent) || 0));

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', flexWrap: 'wrap' }}>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '0.8rem', fontWeight: 700, color: 'var(--ink-primary)' }}>
          <Icon size={14} color={barColor} />
          <span>{label}</span>
        </span>
        <span className="tabular-nums" style={{ fontSize: '0.76rem', fontWeight: 600, color: 'var(--ink-secondary)' }}>
          {usedMB} MB / {limitMB} MB ({clamped.toFixed(1)}%)
        </span>
      </div>

      <div
        role="progressbar"
        aria-label={label}
        aria-valuenow={Math.round(clamped)}
        aria-valuemin={0}
        aria-valuemax={100}
        style={{
          height: '7px',
          borderRadius: '999px',
          backgroundColor: 'var(--bg-subtle)',
          overflow: 'hidden'
        }}
      >
        <div
          style={{
            height: '100%',
            width: `${Math.max(clamped, clamped > 0 ? 2 : 0)}%`,
            backgroundColor: barColor,
            borderRadius: '999px',
            transition: 'width 0.35s ease'
          }}
        />
      </div>

      {detail && (
        <span style={{ fontSize: '0.72rem', color: 'var(--ink-muted)' }}>
          {detail}
        </span>
      )}
    </div>
  );
};

export const StorageUsageCard = ({ refreshKey = 0, compact = false }) => {
  const { user } = useAuth();
  const userId = user?.id ?? null;

  const isCacheFresh = () =>
    Boolean(
      clientUsageCache &&
      clientUsageCache.userId === userId &&
      clientUsageCache.refreshKey === refreshKey &&
      clientUsageCache.expiresAt > Date.now()
    );

  const [usage, setUsage] = useState(() => (isCacheFresh() ? clientUsageCache.data : null));
  const [loading, setLoading] = useState(() => !isCacheFresh());
  const [loadError, setLoadError] = useState(false);
  const [retryCount, setRetryCount] = useState(0);

  useEffect(() => {
    if (!userId) return;

    if (retryCount === 0 && isCacheFresh()) {
      setUsage(clientUsageCache.data);
      setLoading(false);
      setLoadError(false);
      return;
    }

    const controller = new AbortController();
    let cancelled = false;

    setLoading(true);
    setLoadError(false);
    api
      .get('/users/storage-usage', { signal: controller.signal })
      .then((res) => {
        if (!cancelled && res.success && res.usage) {
          clientUsageCache = {
            userId,
            refreshKey,
            data: res.usage,
            expiresAt: Date.now() + CLIENT_CACHE_TTL_MS
          };
          setUsage(res.usage);
        }
      })
      .catch((err) => {
        if (!cancelled && err?.name !== 'AbortError') {
          setLoadError(true);
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [userId, refreshKey, retryCount]);

  if (loading && !usage) {
    return (
      <div className="skeleton" style={{ height: compact ? '96px' : '118px', marginBottom: compact ? '0' : '18px' }} />
    );
  }

  if (!usage) {
    if (!loadError) return null;
    return (
      <section
        aria-label="Uso de espacio gratuito"
        className={compact ? undefined : 'surface-card'}
        style={{
          padding: '12px 14px',
          marginBottom: compact ? '0' : '18px',
          backgroundColor: compact ? 'var(--bg-canvas)' : undefined,
          border: compact ? '1px solid var(--border)' : undefined,
          borderRadius: compact ? 'var(--radius-sm)' : undefined,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '10px',
          flexWrap: 'wrap'
        }}
      >
        <span style={{ fontSize: '0.8rem', color: 'var(--ink-muted)' }}>
          Uso de espacio no disponible temporalmente.
        </span>
        <button
          type="button"
          onClick={() => setRetryCount((c) => c + 1)}
          className="btn-secondary"
          style={{ padding: '6px 12px', fontSize: '0.78rem', minHeight: '36px' }}
        >
          Reintentar
        </button>
      </section>
    );
  }

  const { database, storage } = usage;
  const hasHighUsage = database.percent >= 80 || storage.percent >= 80;
  const HeadingTag = compact ? 'h3' : 'h2';

  return (
    <section
      aria-label="Uso de espacio gratuito"
      className={compact ? undefined : 'surface-card'}
      style={
        compact
          ? {
              padding: '12px 14px',
              backgroundColor: 'var(--bg-canvas)',
              border: '1px solid var(--border)',
              borderRadius: 'var(--radius-sm)',
              display: 'flex',
              flexDirection: 'column',
              gap: '10px'
            }
          : {
              padding: '15px 18px',
              marginBottom: '18px',
              display: 'flex',
              flexDirection: 'column',
              gap: '12px'
            }
      }
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', flexWrap: 'wrap' }}>
        <HeadingTag style={{ fontSize: '0.82rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--ink-muted)' }}>
          Uso de cuota gratuita
        </HeadingTag>
        <span style={{ fontSize: '0.74rem', color: 'var(--ink-muted)' }}>
          En tu cuenta: {storage.userFileCount} {storage.userFileCount === 1 ? 'archivo' : 'archivos'} ({storage.userUsedMB} MB)
        </span>
      </div>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: compact ? '1fr' : 'repeat(auto-fit, minmax(220px, 1fr))',
          gap: compact ? '10px' : '16px'
        }}
      >
        <UsageBar
          label="Base de datos"
          icon={Database}
          usedMB={database.usedMB}
          limitMB={database.limitMB}
          percent={database.percent}
          status={database.status}
        />
        <UsageBar
          label="Archivos privados (PDF/Foto)"
          icon={HardDrive}
          usedMB={storage.usedMB}
          limitMB={storage.limitMB}
          percent={storage.percent}
          status={storage.status}
          detail={`${storage.fileCount} ${storage.fileCount === 1 ? 'archivo total' : 'archivos totales'} en la nube`}
        />
      </div>

      {hasHighUsage && (
        <div
          role="alert"
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            padding: '8px 10px',
            borderRadius: 'var(--radius-xs)',
            backgroundColor: 'var(--accent-warm-soft)',
            color: 'var(--accent-warm-ink)',
            fontSize: '0.78rem',
            fontWeight: 600
          }}
        >
          <AlertTriangle size={14} style={{ flexShrink: 0 }} />
          <span>
            Estás superando el 80% de tu cuota gratuita. Considera respaldar y depurar archivos antiguos.
          </span>
        </div>
      )}
    </section>
  );
};
