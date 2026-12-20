const jwt = require('jsonwebtoken');
const { get } = require('../config/database');

const isProd = process.env.NODE_ENV === 'production';

if (isProd && !process.env.JWT_SECRET) {
  throw new Error('CRITICAL: JWT_SECRET es obligatorio en producción.');
}

if (!process.env.JWT_SECRET && process.env.NODE_ENV !== 'test') {
  console.warn('[SECURITY WARNING] JWT_SECRET no definido en .env; usando clave temporal de desarrollo.');
}

const JWT_SECRET = process.env.JWT_SECRET || 'medisync_dev_fallback_secret_not_for_prod';

// Caché en memoria de token_version por userId (TTL 45s, máx 2000 entradas)
const TOKEN_VERSION_TTL_MS = 45 * 1000;
const TOKEN_VERSION_CACHE_MAX = 2000;
const tokenVersionCache = new Map();

const getCachedTokenVersion = (userId) => {
  const key = String(userId);
  const entry = tokenVersionCache.get(key);
  if (!entry) return null;
  if (entry.expiresAt <= Date.now()) {
    tokenVersionCache.delete(key);
    return null;
  }
  return entry.tokenVersion;
};

const setCachedTokenVersion = (userId, tokenVersion) => {
  const key = String(userId);
  if (tokenVersionCache.size >= TOKEN_VERSION_CACHE_MAX && !tokenVersionCache.has(key)) {
    const oldestKey = tokenVersionCache.keys().next().value;
    if (oldestKey !== undefined) tokenVersionCache.delete(oldestKey);
  }
  tokenVersionCache.set(key, {
    tokenVersion,
    expiresAt: Date.now() + TOKEN_VERSION_TTL_MS
  });
};

const invalidateTokenVersionCache = (userId) => {
  if (userId === undefined || userId === null) return;
  tokenVersionCache.delete(String(userId));
};

const verifyToken = async (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({
      success: false,
      error: 'Acceso no autorizado. Token JWT requerido.'
    });
  }

  const token = authHeader.split(' ')[1];

  let decoded;
  try {
    decoded = jwt.verify(token, JWT_SECRET, { algorithms: ['HS256'] });
  } catch {
    return res.status(401).json({
      success: false,
      error: 'Token inválido o expirado.'
    });
  }

  try {
    let currentVersion = getCachedTokenVersion(decoded.id);

    if (currentVersion === null) {
      const dbUser = await get('SELECT id, token_version FROM users WHERE id = ?', [decoded.id]);
      if (!dbUser) {
        return res.status(401).json({
          success: false,
          error: 'Sesión inválida. Usuario no encontrado.'
        });
      }
      currentVersion = Number(dbUser.token_version) || 1;
      setCachedTokenVersion(decoded.id, currentVersion);
    }

    const tokenVersion = Number(decoded.tv) || 1;

    if (tokenVersion !== currentVersion) {
      return res.status(401).json({
        success: false,
        error: 'Tu sesión fue cerrada por seguridad. Inicia sesión nuevamente.'
      });
    }

    req.user = decoded;
    next();
  } catch (err) {
    next(err);
  }
};

module.exports = {
  verifyToken,
  JWT_SECRET,
  invalidateTokenVersionCache
};
