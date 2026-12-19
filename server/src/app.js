const express = require('express');
const cors = require('cors');
const dotenv = require('dotenv');

dotenv.config();

const authRoutes = require('./routes/authRoutes');
const citasRoutes = require('./routes/citasRoutes');
const documentosRoutes = require('./routes/documentosRoutes');
const usersRoutes = require('./routes/usersRoutes');
const familiaresRoutes = require('./routes/familiaresRoutes');
const errorHandler = require('./middlewares/errorMiddleware');
const { securityHeaders, createRateLimiter } = require('./middlewares/securityMiddleware');
const { dbMode } = require('./config/database');
const { storageMode } = require('./services/storageService');

const app = express();
const PORT = process.env.PORT || 5000;

app.disable('x-powered-by');

// CORS restringido por lista blanca en CORS_ORIGIN
const allowedOrigins = (process.env.CORS_ORIGIN || 'http://localhost:3000,http://127.0.0.1:3000')
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean);

app.use(securityHeaders);
app.use(cors({
  origin: (origin, callback) => {
    // Permitir peticiones sin Origin (CLI, pruebas servidor-a-servidor, apps móviles nativas)
    if (!origin || allowedOrigins.includes(origin)) {
      return callback(null, true);
    }
    return callback(new Error('Origen no permitido por política CORS.'));
  },
  credentials: true
}));
app.use(express.json({ limit: '1mb' }));

// Ruta raíz para evitar 404 al acceder a http://localhost:5000
app.get('/', (req, res) => {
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

// Health Check
app.get('/api/health', (req, res) => {
  res.json({
    status: 'OK',
    timestamp: new Date().toISOString(),
    service: 'MediSync API Server',
    database: dbMode,
    storage: storageMode
  });
});

// Rate limiter para proteger login/registro contra fuerza bruta
const authLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 30,
  message: 'Demasiados intentos de autenticación. Intenta de nuevo en unos minutos.'
});

// Rutas de la API REST
app.use('/api/auth', authLimiter, authRoutes);
app.use('/api/citas', citasRoutes);
app.use('/api/documentos', documentosRoutes);
app.use('/api/users', usersRoutes);
app.use('/api/familiares', familiaresRoutes);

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
