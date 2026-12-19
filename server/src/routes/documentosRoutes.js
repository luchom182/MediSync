const express = require('express');
const os = require('os');
const crypto = require('crypto');
const multer = require('multer');
const router = express.Router();
const {
  getAllDocumentos,
  toggleDocumento,
  uploadDocumentoFile,
  getDocumentoFileUrl,
  downloadDocumentoFile,
  deleteDocumentoFile,
  deleteDocumento
} = require('../controllers/documentosController');
const { verifyToken } = require('../middlewares/authMiddleware');
const { validateNumericId } = require('../middlewares/validateMiddleware');
const { createRateLimiter, noStoreHeader } = require('../middlewares/securityMiddleware');
const { ALLOWED_MIME_TYPES, MAX_FILE_SIZE_BYTES } = require('../services/storageService');
const { get } = require('../config/database');

const uploadLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 30,
  message: 'Demasiadas subidas de archivos. Espera unos minutos e intenta nuevamente.'
});

const downloadLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 120,
  message: 'Demasiadas descargas de archivos. Espera unos minutos e intenta nuevamente.'
});

const writeLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 120,
  message: 'Demasiadas modificaciones de documentos. Espera unos minutos e intenta nuevamente.'
});

// Verificar propiedad del documento antes de escribir el archivo temporal en disco (y reusar en el controlador)
const verifyDocOwnership = async (req, res, next) => {
  try {
    const owned = await get(
      `SELECT d.*, c.user_id
       FROM documentos d
       JOIN citas c ON d.cita_id = c.id
       WHERE d.id = ? AND c.user_id = ?`,
      [req.params.id, req.user.id]
    );
    if (!owned) {
      return res.status(404).json({ success: false, error: 'Documento no encontrado.' });
    }
    req.ownedDoc = owned;
    next();
  } catch (err) {
    next(err);
  }
};

const upload = multer({
  storage: multer.diskStorage({
    destination: os.tmpdir(),
    filename: (req, file, cb) => {
      cb(null, `medisync_${Date.now()}_${crypto.randomBytes(8).toString('hex')}`);
    }
  }),
  limits: {
    fileSize: MAX_FILE_SIZE_BYTES
  },
  fileFilter: (req, file, cb) => {
    if (ALLOWED_MIME_TYPES.includes(file.mimetype)) {
      cb(null, true);
    } else {
      const err = new Error('Formato no permitido. Sube un archivo PDF o imagen (JPG, PNG, WEBP).');
      err.statusCode = 400;
      cb(err);
    }
  }
});

router.use(verifyToken);

router.get('/', noStoreHeader, getAllDocumentos);
router.patch('/:id/toggle', writeLimiter, validateNumericId('id'), toggleDocumento);
router.post('/:id/file', uploadLimiter, validateNumericId('id'), verifyDocOwnership, upload.single('file'), uploadDocumentoFile);
router.get('/:id/file', downloadLimiter, noStoreHeader, validateNumericId('id'), getDocumentoFileUrl);
router.get('/:id/file/download', downloadLimiter, noStoreHeader, validateNumericId('id'), downloadDocumentoFile);
router.delete('/:id/file', writeLimiter, validateNumericId('id'), deleteDocumentoFile);
router.delete('/:id', writeLimiter, validateNumericId('id'), deleteDocumento);

module.exports = router;
