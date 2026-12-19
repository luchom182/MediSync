const express = require('express');
const router = express.Router();
const { getCitas, getCitaById, createCita, updateCita, deleteCita } = require('../controllers/citasController');
const { addDocumento } = require('../controllers/documentosController');
const { verifyToken } = require('../middlewares/authMiddleware');
const { validateNumericId } = require('../middlewares/validateMiddleware');
const { createRateLimiter } = require('../middlewares/securityMiddleware');

const writeLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 120,
  message: 'Demasiadas operaciones de escritura. Espera unos minutos e intenta nuevamente.'
});

router.use(verifyToken);

router.get('/', getCitas);
router.post('/', writeLimiter, createCita);
router.get('/:id', validateNumericId('id'), getCitaById);
router.put('/:id', writeLimiter, validateNumericId('id'), updateCita);
router.delete('/:id', writeLimiter, validateNumericId('id'), deleteCita);

// Ruta para añadir documento a una cita específica
router.post('/:citaId/documentos', writeLimiter, validateNumericId('citaId'), addDocumento);

module.exports = router;
