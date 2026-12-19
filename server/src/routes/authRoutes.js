const express = require('express');
const router = express.Router();
const { register, login, googleAuth, getMe, logout } = require('../controllers/authController');
const { verifyToken } = require('../middlewares/authMiddleware');
const { createRateLimiter } = require('../middlewares/securityMiddleware');

const authWriteLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 25,
  message: 'Demasiados intentos de autenticación. Espera unos minutos e intenta nuevamente.'
});

// Rutas públicas de autenticación (protegidas con rate limit)
router.post('/register', authWriteLimiter, register);
router.post('/login', authWriteLimiter, login);
router.post('/google', authWriteLimiter, googleAuth);

// Rutas autenticadas de sesión
router.get('/me', verifyToken, getMe);
router.post('/logout', verifyToken, logout);

module.exports = router;
