const express = require('express');
const router = express.Router();
const { getProfile, updateProfile, getStorageUsageHandler } = require('../controllers/usersController');
const { verifyToken } = require('../middlewares/authMiddleware');
const { createRateLimiter } = require('../middlewares/securityMiddleware');

const profileUpdateLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 20,
  message: 'Demasiados intentos de actualización de perfil. Espera unos minutos e intenta nuevamente.'
});

router.use(verifyToken);

router.get('/profile', getProfile);
router.put('/profile', profileUpdateLimiter, updateProfile);
router.get('/storage-usage', getStorageUsageHandler);

module.exports = router;
