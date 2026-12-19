const express = require('express');
const router = express.Router();
const { getFamiliares, createFamiliar, updateFamiliar, deleteFamiliar } = require('../controllers/familiaresController');
const { verifyToken } = require('../middlewares/authMiddleware');
const { validateNumericId } = require('../middlewares/validateMiddleware');
const { createRateLimiter } = require('../middlewares/securityMiddleware');

const writeLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 100,
  message: 'Demasiadas operaciones sobre familiares. Espera unos minutos e intenta nuevamente.'
});

router.use(verifyToken);

router.get('/', getFamiliares);
router.post('/', writeLimiter, createFamiliar);
router.put('/:id', writeLimiter, validateNumericId('id'), updateFamiliar);
router.delete('/:id', writeLimiter, validateNumericId('id'), deleteFamiliar);

module.exports = router;
