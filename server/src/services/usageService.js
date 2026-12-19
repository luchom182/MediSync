const fs = require('fs');
const path = require('path');
const { get, dbMode } = require('../config/database');
const { storageMode, BUCKET_NAME } = require('./storageService');

const CACHE_TTL_MS = 60 * 1000;
const DB_LIMIT_MB = Math.max(1, Number(process.env.FREE_TIER_DB_LIMIT_MB) || 500);
const STORAGE_LIMIT_MB = Math.max(1, Number(process.env.FREE_TIER_STORAGE_LIMIT_MB) || 1024);
const DB_LIMIT_BYTES = DB_LIMIT_MB * 1024 * 1024;
const STORAGE_LIMIT_BYTES = STORAGE_LIMIT_MB * 1024 * 1024;

let globalCache = null;

const getQuotaStatus = (percent) => {
  if (percent >= 90) return 'critical';
  if (percent >= 70) return 'warning';
  return 'ok';
};

const round2 = (n) => Math.round(n * 100) / 100;

const invalidateStorageUsageCache = () => {
  globalCache = null;
};

const fetchGlobalUsage = async () => {
  const now = Date.now();
  if (globalCache && globalCache.expiresAt > now) {
    return globalCache.data;
  }

  let dbBytes = 0;
  let storageBytes = 0;
  let fileCount = 0;
  let storageSource = 'documentos_fallback';

  if (dbMode === 'postgres') {
    const dbRow = await get('SELECT pg_database_size(current_database())::bigint AS db_bytes');
    dbBytes = Number(dbRow?.db_bytes) || 0;

    try {
      const objRow = await get(
        `SELECT COUNT(*)::int AS file_count,
                COALESCE(SUM((metadata->>'size')::bigint), 0)::bigint AS storage_bytes
         FROM storage.objects
         WHERE bucket_id = ?`,
        [BUCKET_NAME]
      );
      fileCount = Number(objRow?.file_count) || 0;
      storageBytes = Number(objRow?.storage_bytes) || 0;
      storageSource = 'storage.objects';
    } catch {
      const fallbackRow = await get(
        `SELECT COUNT(*)::int AS file_count,
                COALESCE(SUM(file_size), 0)::bigint AS storage_bytes
         FROM documentos
         WHERE file_path IS NOT NULL`
      );
      fileCount = Number(fallbackRow?.file_count) || 0;
      storageBytes = Number(fallbackRow?.storage_bytes) || 0;
      storageSource = 'documentos_fallback';
    }
  } else {
    const dbPath = path.resolve(__dirname, '../../database.sqlite');
    try {
      const stat = await fs.promises.stat(dbPath);
      dbBytes = Number(stat.size) || 0;
    } catch {
      dbBytes = 0;
    }

    const row = await get(
      `SELECT COUNT(*) AS file_count,
              COALESCE(SUM(file_size), 0) AS storage_bytes
       FROM documentos
       WHERE file_path IS NOT NULL`
    );
    fileCount = Number(row?.file_count) || 0;
    storageBytes = Number(row?.storage_bytes) || 0;
    storageSource = 'local_sqlite';
  }

  const data = {
    dbBytes,
    storageBytes,
    fileCount,
    storageSource,
    cachedAt: new Date(now).toISOString()
  };

  globalCache = {
    data,
    expiresAt: now + CACHE_TTL_MS
  };

  return data;
};

const getStorageUsage = async (userId) => {
  const [globalData, userRow] = await Promise.all([
    fetchGlobalUsage(),
    get(
      `SELECT
        SUM(CASE WHEN c.user_id = ? THEN 1 ELSE 0 END) AS user_file_count,
        COALESCE(SUM(CASE WHEN c.user_id = ? THEN d.file_size ELSE 0 END), 0) AS user_storage_bytes,
        COALESCE(SUM(d.file_size), 0) AS tracked_global_bytes
       FROM documentos d
       INNER JOIN citas c ON c.id = d.cita_id
       WHERE d.file_path IS NOT NULL`,
      [userId, userId]
    )
  ]);

  const dbUsedMB = round2(globalData.dbBytes / (1024 * 1024));
  const dbPercent = round2(Math.min(100, (globalData.dbBytes / DB_LIMIT_BYTES) * 100));

  const storageUsedMB = round2(globalData.storageBytes / (1024 * 1024));
  const storagePercent = round2(Math.min(100, (globalData.storageBytes / STORAGE_LIMIT_BYTES) * 100));

  const userStorageBytes = Number(userRow?.user_storage_bytes) || 0;
  const userFileCount = Number(userRow?.user_file_count) || 0;
  const trackedGlobalBytes = Number(userRow?.tracked_global_bytes) || 0;
  const orphanBytesEstimate =
    globalData.storageSource === 'storage.objects'
      ? Math.max(0, globalData.storageBytes - trackedGlobalBytes)
      : 0;

  return {
    mode: {
      database: dbMode,
      storage: storageMode
    },
    database: {
      usedBytes: globalData.dbBytes,
      usedMB: dbUsedMB,
      limitMB: DB_LIMIT_MB,
      percent: dbPercent,
      status: getQuotaStatus(dbPercent)
    },
    storage: {
      bucket: BUCKET_NAME,
      source: globalData.storageSource,
      usedBytes: globalData.storageBytes,
      usedMB: storageUsedMB,
      limitMB: STORAGE_LIMIT_MB,
      percent: storagePercent,
      fileCount: globalData.fileCount,
      status: getQuotaStatus(storagePercent),
      userUsedMB: round2(userStorageBytes / (1024 * 1024)),
      userFileCount,
      orphanBytesEstimate
    },
    cachedAt: globalData.cachedAt
  };
};

module.exports = {
  getStorageUsage,
  invalidateStorageUsageCache
};
