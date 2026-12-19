const express = require('express');
const router = express.Router();
const { getCitas, getCitaById, createCita, updateCita, deleteCita } = require('../controllers/citasController');
const { addDocumento } = require('../controllers/documentosController');
const { verifyToken } = require('../middlewares/authMiddleware');
const { validateNumericId } = require('../middlewares/validateMiddleware');

router.use(verifyToken);

router.get('/', getCitas);
router.post('/', createCita);
router.get('/:id', validateNumericId('id'), getCitaById);
router.put('/:id', validateNumericId('id'), updateCita);
router.delete('/:id', validateNumericId('id'), deleteCita);

// Ruta para añadir documento a una cita específica
router.post('/:citaId/documentos', validateNumericId('citaId'), addDocumento);

module.exports = router;
