const express = require('express');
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
const { ALLOWED_MIME_TYPES, MAX_FILE_SIZE_BYTES } = require('../services/storageService');

const upload = multer({
  storage: multer.memoryStorage(),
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

router.get('/', getAllDocumentos);
router.patch('/:id/toggle', toggleDocumento);
router.post('/:id/file', upload.single('file'), uploadDocumentoFile);
router.get('/:id/file', getDocumentoFileUrl);
router.get('/:id/file/download', downloadDocumentoFile);
router.delete('/:id/file', deleteDocumentoFile);
router.delete('/:id', deleteDocumento);

module.exports = router;
