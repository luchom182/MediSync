const express = require('express');
const router = express.Router();
const { getProfile, updateProfile, getStorageUsageHandler } = require('../controllers/usersController');
const { verifyToken } = require('../middlewares/authMiddleware');
const { createRateLimiter } = require('../middlewares/securityMiddleware');

const profileUpdateLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 20,
  keyPrefix: 'profile-put',
  message: 'Demasiados intentos de actualización de perfil. Espera unos minutos e intenta nuevamente.'
});

const storageUsageLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 60,
  keyPrefix: 'storage-usage',
  message: 'Demasiadas consultas de uso de espacio. Espera unos minutos e intenta nuevamente.'
});

router.use(verifyToken);

router.get('/profile', getProfile);
router.put('/profile', profileUpdateLimiter, updateProfile);
router.get('/storage-usage', storageUsageLimiter, getStorageUsageHandler);

module.exports = router;
