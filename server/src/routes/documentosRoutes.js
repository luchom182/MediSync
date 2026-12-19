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

const uploadLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 30,
  message: 'Demasiadas subidas de archivos. Espera unos minutos e intenta nuevamente.'
});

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
router.patch('/:id/toggle', validateNumericId('id'), toggleDocumento);
router.post('/:id/file', uploadLimiter, validateNumericId('id'), upload.single('file'), uploadDocumentoFile);
router.get('/:id/file', noStoreHeader, validateNumericId('id'), getDocumentoFileUrl);
router.get('/:id/file/download', noStoreHeader, validateNumericId('id'), downloadDocumentoFile);
router.delete('/:id/file', validateNumericId('id'), deleteDocumentoFile);
router.delete('/:id', validateNumericId('id'), deleteDocumento);

module.exports = router;
