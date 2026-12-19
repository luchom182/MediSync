const express = require('express');
const router = express.Router();
const { getFamiliares, createFamiliar, updateFamiliar, deleteFamiliar } = require('../controllers/familiaresController');
const { verifyToken } = require('../middlewares/authMiddleware');
const { validateNumericId } = require('../middlewares/validateMiddleware');

router.use(verifyToken);

router.get('/', getFamiliares);
router.post('/', createFamiliar);
router.put('/:id', validateNumericId('id'), updateFamiliar);
router.delete('/:id', validateNumericId('id'), deleteFamiliar);

module.exports = router;
