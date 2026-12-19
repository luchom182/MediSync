const fs = require('fs');
const path = require('path');
const { get, dbMode } = require('../config/database');
const { BUCKET_NAME } = require('./storageService');

const CACHE_TTL_MS = 60 * 1000;
const DB_LIMIT_MB = Math.max(1, Number(process.env.FREE_TIER_DB_LIMIT_MB) || 500);
const STORAGE_LIMIT_MB = Math.max(1, Number(process.env.FREE_TIER_STORAGE_LIMIT_MB) || 1024);
const DB_LIMIT_BYTES = DB_LIMIT_MB * 1024 * 1024;
const STORAGE_LIMIT_BYTES = STORAGE_LIMIT_MB * 1024 * 1024;

let globalCache = null;
let globalInFlight = null;
let cacheVersion = 0;

const getQuotaStatus = (percent) => {
  if (percent >= 90) return 'critical';
  if (percent >= 70) return 'warning';
  return 'ok';
};

const round2 = (n) => Math.round(n * 100) / 100;

const invalidateStorageUsageCache = () => {
  cacheVersion += 1;
  globalCache = null;
  globalInFlight = null;
};

const computeGlobalUsage = async (versionAtStart) => {
  const now = Date.now();
  let dbBytes = 0;
  let storageBytes = 0;
  let fileCount = 0;
  let trackedGlobalBytes = 0;
  let hasBucketMetrics = false;

  if (dbMode === 'postgres') {
    const [dbRow, trackedRow] = await Promise.all([
      get('SELECT pg_database_size(current_database())::bigint AS db_bytes'),
      get(
        `SELECT COUNT(*)::int AS tracked_count,
                COALESCE(SUM(file_size), 0)::bigint AS tracked_bytes
         FROM documentos
         WHERE file_path IS NOT NULL`
      )
    ]);

    dbBytes = Number(dbRow?.db_bytes) || 0;
    trackedGlobalBytes = Number(trackedRow?.tracked_bytes) || 0;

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
      hasBucketMetrics = true;
    } catch {
      fileCount = Number(trackedRow?.tracked_count) || 0;
      storageBytes = trackedGlobalBytes;
    }
  } else {
    const dbPath = path.resolve(__dirname, '../../database.sqlite');
    const [statResult, row] = await Promise.all([
      fs.promises.stat(dbPath).catch(() => null),
      get(
        `SELECT COUNT(*) AS file_count,
                COALESCE(SUM(file_size), 0) AS storage_bytes
         FROM documentos
         WHERE file_path IS NOT NULL`
      )
    ]);
    dbBytes = Number(statResult?.size) || 0;
    fileCount = Number(row?.file_count) || 0;
    storageBytes = Number(row?.storage_bytes) || 0;
    trackedGlobalBytes = storageBytes;
  }

  const data = {
    dbBytes,
    storageBytes,
    fileCount,
    trackedGlobalBytes,
    hasBucketMetrics,
    cachedAt: new Date(now).toISOString()
  };

  if (versionAtStart === cacheVersion) {
    globalCache = {
      data,
      expiresAt: now + CACHE_TTL_MS
    };
  }

  return data;
};

const fetchGlobalUsage = async () => {
  const now = Date.now();
  if (globalCache && globalCache.expiresAt > now) {
    return globalCache.data;
  }

  if (!globalInFlight) {
    const startVersion = cacheVersion;
    const promise = computeGlobalUsage(startVersion).finally(() => {
      if (globalInFlight === promise) {
        globalInFlight = null;
      }
    });
    globalInFlight = promise;
  }

  return globalInFlight;
};

const getStorageUsage = async (userId) => {
  const [globalData, userRow] = await Promise.all([
    fetchGlobalUsage(),
    get(
      `SELECT
        COUNT(*) AS user_file_count,
        COALESCE(SUM(d.file_size), 0) AS user_storage_bytes
       FROM documentos d
       INNER JOIN citas c ON c.id = d.cita_id
       WHERE c.user_id = ? AND d.file_path IS NOT NULL`,
      [userId]
    )
  ]);

  const dbUsedMB = round2(globalData.dbBytes / (1024 * 1024));
  const dbPercent = round2(Math.min(100, (globalData.dbBytes / DB_LIMIT_BYTES) * 100));

  const storageUsedMB = round2(globalData.storageBytes / (1024 * 1024));
  const storagePercent = round2(Math.min(100, (globalData.storageBytes / STORAGE_LIMIT_BYTES) * 100));

  const userStorageBytes = Number(userRow?.user_storage_bytes) || 0;
  const userFileCount = Number(userRow?.user_file_count) || 0;
  const orphanBytesEstimate = globalData.hasBucketMetrics
    ? Math.max(0, globalData.storageBytes - globalData.trackedGlobalBytes)
    : 0;

  return {
    database: {
      usedBytes: globalData.dbBytes,
      usedMB: dbUsedMB,
      limitMB: DB_LIMIT_MB,
      percent: dbPercent,
      status: getQuotaStatus(dbPercent)
    },
    storage: {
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
  STORAGE_LIMIT_BYTES,
  getStorageUsage,
  invalidateStorageUsageCache
};
