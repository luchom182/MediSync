const express = require('express');
const cors = require('cors');
const dotenv = require('dotenv');
const zlib = require('zlib');
const crypto = require('crypto');

dotenv.config();

const authRoutes = require('./routes/authRoutes');
const citasRoutes = require('./routes/citasRoutes');
const documentosRoutes = require('./routes/documentosRoutes');
const usersRoutes = require('./routes/usersRoutes');
const familiaresRoutes = require('./routes/familiaresRoutes');
const errorHandler = require('./middlewares/errorMiddleware');
const { securityHeaders, noStoreHeader } = require('./middlewares/securityMiddleware');
const { dbMode } = require('./config/database');
const { storageMode } = require('./services/storageService');

const app = express();
const PORT = process.env.PORT || 5000;

// Confiar en el proxy inverso de Render para que req.ip sea la IP real del cliente
app.set('trust proxy', 1);
app.disable('x-powered-by');

// CORS restringido por lista blanca en CORS_ORIGIN
const allowedOrigins = (process.env.CORS_ORIGIN || 'http://localhost:3000,http://127.0.0.1:3000')
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean);

// Compresión gzip ligera con zlib nativo para respuestas JSON > 1 KB
const jsonGzipCompression = (req, res, next) => {
  const acceptEncoding = String(req.headers['accept-encoding'] || '');
  if (!/\bgzip\b/i.test(acceptEncoding)) {
    return next();
  }

  const originalJson = res.json.bind(res);
  res.json = (body) => {
    if (res.headersSent || body === undefined) {
      return originalJson(body);
    }

    let serialized;
    try {
      serialized = JSON.stringify(body);
    } catch {
      return originalJson(body);
    }

    if (!serialized || Buffer.byteLength(serialized, 'utf8') <= 1024) {
      return originalJson(body);
    }

    // Preservar ETag / 304 Not Modified solo en respuestas GET cacheables (omitir si Cache-Control incluye no-store)
    const cacheControl = String(res.getHeader('Cache-Control') || '');
    if ((req.method === 'GET' || req.method === 'HEAD') && !/\bno-store\b/i.test(cacheControl)) {
      const etag = `W/"${Buffer.byteLength(serialized, 'utf8').toString(16)}-${crypto
        .createHash('sha1')
        .update(serialized)
        .digest('base64url')
        .slice(0, 16)}"`;
      res.setHeader('ETag', etag);
      if (req.headers['if-none-match'] === etag) {
        return res.status(304).end();
      }
    }

    zlib.gzip(serialized, (err, compressed) => {
      if (err || res.headersSent) {
        if (!res.headersSent) originalJson(body);
        return;
      }
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.setHeader('Content-Encoding', 'gzip');
      res.setHeader('Vary', 'Accept-Encoding');
      res.setHeader('Content-Length', String(compressed.length));
      res.end(compressed);
    });
    return res;
  };

  next();
};

app.use(securityHeaders);
app.use(cors({
  origin: (origin, callback) => {
    // Permitir peticiones sin Origin (CLI, pruebas servidor-a-servidor, apps móviles nativas)
    if (!origin || allowedOrigins.includes(origin)) {
      return callback(null, true);
    }
    const corsErr = new Error('Origen no permitido por política CORS.');
    corsErr.statusCode = 403;
    return callback(corsErr);
  },
  credentials: true
}));
app.use(express.json({ limit: '1mb' }));
app.use(jsonGzipCompression);

// Ruta raíz para evitar 404 al acceder a http://localhost:5000
app.get('/', (req, res) => {
  if (process.env.NODE_ENV === 'production') {
    return res.json({ success: true, status: 'OK' });
  }
  res.json({
    success: true,
    message: '🏥 Servidor Backend MediSync activo.',
    version: '1.1.0',
    endpoints: {
      health: '/api/health',
      auth: '/api/auth',
      citas: '/api/citas',
      documentos: '/api/documentos',
      familiares: '/api/familiares',
      users: '/api/users'
    },
    clientUrl: allowedOrigins[0] || 'http://localhost:3000'
  });
});

// Health Check (minimizado en producción para no exponer detalles internos)
app.get('/api/health', (req, res) => {
  if (process.env.NODE_ENV === 'production') {
    return res.json({
      status: 'OK',
      timestamp: new Date().toISOString()
    });
  }
  res.json({
    status: 'OK',
    timestamp: new Date().toISOString(),
    service: 'MediSync API Server',
    database: dbMode,
    storage: storageMode
  });
});

// Rutas de la API REST (noStoreHeader en rutas clínicas/PII y rate limiter por ruta en authRoutes.js)
app.use('/api/auth', noStoreHeader, authRoutes);
app.use('/api/citas', noStoreHeader, citasRoutes);
app.use('/api/documentos', noStoreHeader, documentosRoutes);
app.use('/api/users', noStoreHeader, usersRoutes);
app.use('/api/familiares', noStoreHeader, familiaresRoutes);

// Manejo de rutas no encontradas (404)
app.use((req, res) => {
  res.status(404).json({
    success: false,
    error: `Ruta no encontrada: ${req.method} ${req.originalUrl}`
  });
});

// Middleware centralizado de errores
app.use(errorHandler);

if (process.env.NODE_ENV !== 'test') {
  app.listen(PORT, () => {
    console.log(`=================================`);
    console.log(`🚀 Servidor backend escuchando en puerto: ${PORT}`);
    console.log(`🏥 Health Check: http://localhost:${PORT}/api/health`);
    console.log(`=================================`);
  });
}

module.exports = app;
