// Cabeceras básicas de seguridad HTTP sin dependencias externas
const securityHeaders = (req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'geolocation=(), microphone=(), camera=()');
  res.setHeader('Content-Security-Policy', "default-src 'none'; frame-ancestors 'none'");
  if (process.env.NODE_ENV === 'production') {
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  }
  next();
};

// Evitar almacenamiento en caché de datos clínicos y enlaces firmados
const noStoreHeader = (req, res, next) => {
  res.setHeader('Cache-Control', 'no-store');
  next();
};

// Limitador ligero en memoria para endpoints sensibles con clave normalizada (anti-bypass)
const createRateLimiter = ({
  windowMs = 15 * 60 * 1000,
  max = 30,
  maxEntries = 5000,
  keyPrefix = 'rl',
  message
} = {}) => {
  const hits = new Map();

  // Limpieza periódica de entradas expiradas para no acumular memoria
  const cleanup = setInterval(() => {
    const now = Date.now();
    for (const [key, entry] of hits.entries()) {
      if (entry.resetAt <= now) {
        hits.delete(key);
      }
    }
  }, windowMs);
  if (cleanup.unref) cleanup.unref();

  return (req, res, next) => {
    if (process.env.NODE_ENV === 'test') return next();

    const actor = req.user?.id ? `u:${req.user.id}` : `ip:${req.ip || req.socket?.remoteAddress || 'unknown'}`;
    const routePattern = req.route?.path
      ? `${req.baseUrl}${req.route.path}`
      : `${req.baseUrl}${req.path}`.toLowerCase().replace(/\/+$/, '');
    const key = `${keyPrefix}:${actor}:${req.method}:${routePattern}`;
    const now = Date.now();
    const current = hits.get(key);

    if (!current || current.resetAt <= now) {
      if (hits.size >= maxEntries) {
        for (const [k, entry] of hits.entries()) {
          if (entry.resetAt <= now) hits.delete(k);
        }
        // Si sigue lleno solo con entradas activas, fallar cerrado (429) en lugar de evictar contadores activos
        if (hits.size >= maxEntries) {
          return res.status(429).json({
            success: false,
            error: message || 'Demasiados intentos en el servidor. Intenta nuevamente en unos minutos.'
          });
        }
      }
      hits.set(key, { count: 1, resetAt: now + windowMs });
      return next();
    }

    current.count += 1;
    if (current.count > max) {
      const retryAfterSec = Math.ceil((current.resetAt - now) / 1000);
      res.setHeader('Retry-After', String(retryAfterSec));
      return res.status(429).json({
        success: false,
        error: message || 'Demasiados intentos. Por favor espera unos minutos e intenta nuevamente.'
      });
    }

    next();
  };
};

module.exports = {
  securityHeaders,
  noStoreHeader,
  createRateLimiter
};
