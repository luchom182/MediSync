const fs = require('fs');
const { query, get, run } = require('../config/database');
const {
  uploadMedicalFile,
  getMedicalFileAccess,
  deleteMedicalFile
} = require('../services/storageService');
const { POSITIVE_INT_REGEX, checkMaxLength } = require('../middlewares/validateMiddleware');
const { getStorageUsage, invalidateStorageUsageCache } = require('../services/usageService');

const NON_NEGATIVE_INT_REGEX = /^\d{1,10}$/;
const MAX_PAGE_LIMIT = 200;
const MAX_DOCS_PER_CITA = 30;
const STORAGE_HARD_QUOTA_PCT = 95;
const PUBLIC_DOC_COLUMNS = 'id, cita_id, nombre, categoria, completado, file_name, file_mime, file_size, created_at';

const sanitizeDocResponse = (doc) => {
  if (!doc) return null;
  const { file_path: _omitPath, user_id: _omitUser, ...safeDoc } = doc;
  return safeDoc;
};

// Bóveda de Documentos: lista todos los archivos adjuntos del usuario (filtrables por familiar)
const getAllDocumentos = async (req, res, next) => {
  try {
    const userId = req.user.id;
    const { familiar_id, categoria, limit, offset } = req.query;

    let parsedLimit = null;
    let parsedOffset = null;

    if (limit !== undefined && limit !== '') {
      const rawLimit = String(limit);
      if (!POSITIVE_INT_REGEX.test(rawLimit) || Number(rawLimit) > MAX_PAGE_LIMIT) {
        return res.status(400).json({
          success: false,
          error: `Parámetro 'limit' inválido. Debe ser un entero entre 1 y ${MAX_PAGE_LIMIT}.`
        });
      }
      parsedLimit = Number(rawLimit);
    }

    if (offset !== undefined && offset !== '') {
      const rawOffset = String(offset);
      if (!NON_NEGATIVE_INT_REGEX.test(rawOffset)) {
        return res.status(400).json({
          success: false,
          error: "Parámetro 'offset' inválido. Debe ser un entero mayor o igual a 0."
        });
      }
      parsedOffset = Number(rawOffset);
      if (parsedLimit === null) {
        parsedLimit = 100;
      }
    }

    let sql = `
      SELECT
        d.id,
        d.cita_id,
        d.nombre,
        d.categoria,
        d.completado,
        d.file_name,
        d.file_mime,
        d.file_size,
        d.created_at,
        c.titulo AS cita_titulo,
        c.especialidad AS cita_especialidad,
        c.tipo AS cita_tipo,
        c.fecha AS cita_fecha,
        c.estado AS cita_estado,
        c.familiar_id,
        f.nombre AS familiar_nombre,
        f.parentesco AS familiar_parentesco,
        f.color_tag AS familiar_color
      FROM documentos d
      JOIN citas c ON d.cita_id = c.id
      LEFT JOIN familiares f ON c.familiar_id = f.id
      WHERE c.user_id = ? AND d.file_path IS NOT NULL
    `;

    const params = [userId];

    if (familiar_id) {
      if (familiar_id === 'titular') {
        sql += ' AND c.familiar_id IS NULL';
      } else {
        if (!POSITIVE_INT_REGEX.test(String(familiar_id))) {
          return res.status(400).json({
            success: false,
            error: "Identificador 'familiar_id' inválido."
          });
        }
        sql += ' AND c.familiar_id = ?';
        params.push(Number(familiar_id));
      }
    }

    if (categoria) {
      sql += ' AND d.categoria = ?';
      params.push(categoria);
    }

    sql += ' ORDER BY d.created_at DESC, d.id DESC';

    if (parsedLimit !== null) {
      sql += ' LIMIT ?';
      params.push(parsedLimit);
      if (parsedOffset !== null) {
        sql += ' OFFSET ?';
        params.push(parsedOffset);
      }
    } else {
      sql += ' LIMIT ?';
      params.push(MAX_PAGE_LIMIT);
    }

    const documentos = await query(sql, params);

    res.json({
      success: true,
      count: documentos.length,
      documentos
    });
  } catch (err) {
    next(err);
  }
};

const findOwnedDocument = async (docId, userId) => {
  return get(
    `SELECT d.*, c.user_id 
     FROM documentos d 
     JOIN citas c ON d.cita_id = c.id 
     WHERE d.id = ? AND c.user_id = ?`,
    [docId, userId]
  );
};

// Alternar estado completado (toggle 0 <-> 1)
const toggleDocumento = async (req, res, next) => {
  try {
    const userId = req.user.id;
    const docId = req.params.id;

    const doc = await findOwnedDocument(docId, userId);
    if (!doc) {
      return res.status(404).json({ success: false, error: 'Documento no encontrado o no pertenece a una cita del usuario.' });
    }

    const nuevoEstado = Number(doc.completado) === 1 ? 0 : 1;

    await run('UPDATE documentos SET completado = ? WHERE id = ?', [nuevoEstado, docId]);

    res.json({
      success: true,
      message: `Documento marcado como ${nuevoEstado === 1 ? 'completado' : 'pendiente'}.`,
      documento: sanitizeDocResponse({ ...doc, completado: nuevoEstado })
    });
  } catch (err) {
    next(err);
  }
};

// Agregar un nuevo ítem al checklist de una cita
const addDocumento = async (req, res, next) => {
  try {
    const userId = req.user.id;
    const citaId = req.params.citaId;
    const nombre = typeof req.body.nombre === 'string' ? req.body.nombre.trim() : '';
    const categoria = typeof req.body.categoria === 'string' && req.body.categoria.trim()
      ? req.body.categoria.trim()
      : 'Requisito';

    if (!nombre) {
      return res.status(400).json({ success: false, error: 'El nombre del documento es obligatorio.' });
    }

    const lengthErr = checkMaxLength([
      ['nombre', nombre, 200],
      ['categoria', categoria, 80]
    ]);
    if (lengthErr) return res.status(400).json({ success: false, error: lengthErr });

    const cita = await get('SELECT id FROM citas WHERE id = ? AND user_id = ?', [citaId, userId]);
    if (!cita) {
      return res.status(404).json({ success: false, error: 'Cita no encontrada.' });
    }

    const countRow = await get('SELECT COUNT(*) AS cnt FROM documentos WHERE cita_id = ?', [citaId]);
    if (Number(countRow?.cnt) >= MAX_DOCS_PER_CITA) {
      return res.status(400).json({
        success: false,
        error: `No se pueden incluir más de ${MAX_DOCS_PER_CITA} documentos por cita.`
      });
    }

    const result = await run(
      'INSERT INTO documentos (cita_id, nombre, categoria, completado) VALUES (?, ?, ?, 0)',
      [citaId, nombre, categoria]
    );

    const newDoc = await get(`SELECT ${PUBLIC_DOC_COLUMNS} FROM documentos WHERE id = ?`, [result.lastID]);

    res.status(201).json({
      success: true,
      message: 'Ítem agregado a la lista de chequeo.',
      documento: newDoc
    });
  } catch (err) {
    next(err);
  }
};

// Subir foto o PDF a un requisito del checklist (Storage privado)
const uploadDocumentoFile = async (req, res, next) => {
  try {
    const userId = req.user.id;
    const docId = req.params.id;

    if (!req.file) {
      return res.status(400).json({
        success: false,
        error: 'Debes adjuntar un archivo (PDF, JPG, PNG o WEBP).'
      });
    }

    const doc = req.ownedDoc || (await findOwnedDocument(docId, userId));
    if (!doc) {
      return res.status(404).json({ success: false, error: 'Documento no encontrado.' });
    }

    // Proteger cuota gratuita antes de subir a Storage
    if (process.env.NODE_ENV !== 'test') {
      const usage = await getStorageUsage(userId);
      if (usage.storage.percent >= STORAGE_HARD_QUOTA_PCT) {
        return res.status(507).json({
          success: false,
          error: 'El almacenamiento gratuito alcanzó el límite de seguridad (95%). Elimina archivos antiguos antes de subir nuevos.'
        });
      }
    }

    const uploaded = await uploadMedicalFile({
      userId,
      citaId: doc.cita_id,
      docId: doc.id,
      filePath: req.file.path,
      buffer: req.file.buffer,
      originalName: req.file.originalname,
      mimeType: req.file.mimetype
    });

    try {
      await run(
        `UPDATE documentos
         SET file_path = ?, file_name = ?, file_mime = ?, file_size = ?, completado = 1
         WHERE id = ?`,
        [uploaded.file_path, uploaded.file_name, uploaded.file_mime, uploaded.file_size, docId]
      );
    } catch (dbErr) {
      // Evitar archivo huérfano en Storage si falla la escritura en BD
      await deleteMedicalFile(uploaded.file_path);
      throw dbErr;
    }

    // Eliminar archivo anterior solo después de confirmar el nuevo en BD
    if (doc.file_path && doc.file_path !== uploaded.file_path) {
      await deleteMedicalFile(doc.file_path);
    }

    invalidateStorageUsageCache();

    res.json({
      success: true,
      message: 'Archivo adjuntado y requisito marcado como listo.',
      documento: sanitizeDocResponse({
        ...doc,
        file_name: uploaded.file_name,
        file_mime: uploaded.file_mime,
        file_size: uploaded.file_size,
        completado: 1
      })
    });
  } catch (err) {
    next(err);
  } finally {
    if (req.file && req.file.path) {
      await fs.promises.unlink(req.file.path).catch(() => {});
    }
  }
};

// Obtener enlace seguro firmado (Supabase) o información para descarga autenticada (local)
const getDocumentoFileUrl = async (req, res, next) => {
  try {
    const userId = req.user.id;
    const docId = req.params.id;

    const doc = await findOwnedDocument(docId, userId);
    if (!doc || !doc.file_path) {
      return res.status(404).json({ success: false, error: 'Este requisito no tiene archivo adjunto.' });
    }

    const access = await getMedicalFileAccess(doc.file_path, doc.file_name);
    if (!access) {
      return res.status(404).json({ success: false, error: 'Archivo no encontrado en almacenamiento.' });
    }

    res.setHeader('Cache-Control', 'no-store');

    if (access.mode === 'signed_url') {
      return res.json({
        success: true,
        mode: 'signed_url',
        url: access.url,
        file_name: doc.file_name,
        file_mime: doc.file_mime
      });
    }

    return res.json({
      success: true,
      mode: 'stream',
      downloadPath: `/documentos/${docId}/file/download`,
      file_name: doc.file_name,
      file_mime: doc.file_mime
    });
  } catch (err) {
    next(err);
  }
};

// Descarga directa autenticada (usada cuando corre en modo local fallback)
const downloadDocumentoFile = async (req, res, next) => {
  try {
    const userId = req.user.id;
    const docId = req.params.id;

    const doc = await findOwnedDocument(docId, userId);
    if (!doc || !doc.file_path) {
      return res.status(404).json({ success: false, error: 'Archivo no encontrado.' });
    }

    const access = await getMedicalFileAccess(doc.file_path, doc.file_name);
    if (!access) {
      return res.status(404).json({ success: false, error: 'Archivo no encontrado en disco.' });
    }

    res.setHeader('Cache-Control', 'no-store');

    if (access.mode === 'signed_url') {
      return res.redirect(access.url);
    }

    res.setHeader('Content-Type', doc.file_mime || 'application/octet-stream');
    res.setHeader('Content-Disposition', `attachment; filename="${encodeURIComponent(doc.file_name || 'archivo')}"`);
    res.setHeader('Content-Security-Policy', 'sandbox');
    return res.sendFile(access.absolutePath);
  } catch (err) {
    next(err);
  }
};

// Eliminar solo el archivo adjunto sin borrar el ítem del checklist
const deleteDocumentoFile = async (req, res, next) => {
  try {
    const userId = req.user.id;
    const docId = req.params.id;

    const doc = req.ownedDoc || (await findOwnedDocument(docId, userId));
    if (!doc) {
      return res.status(404).json({ success: false, error: 'Documento no encontrado.' });
    }

    // Proteger cuota gratuita antes de subir a Storage
    if (process.env.NODE_ENV !== 'test') {
      const usage = await getStorageUsage(userId);
      if (usage.storage.percent >= STORAGE_HARD_QUOTA_PCT) {
        return res.status(507).json({
          success: false,
          error: 'El almacenamiento gratuito alcanzó el límite de seguridad (95%). Elimina archivos antiguos antes de subir nuevos.'
        });
      }
    }

    if (doc.file_path) {
      await deleteMedicalFile(doc.file_path);
    }

    await run(
      'UPDATE documentos SET file_path = NULL, file_name = NULL, file_mime = NULL, file_size = NULL WHERE id = ?',
      [docId]
    );

    invalidateStorageUsageCache();

    res.json({
      success: true,
      message: 'Archivo adjunto eliminado.',
      documento: sanitizeDocResponse({
        ...doc,
        file_name: null,
        file_mime: null,
        file_size: null
      })
    });
  } catch (err) {
    next(err);
  }
};

// Eliminar un documento del checklist (y su archivo en Storage si existe)
const deleteDocumento = async (req, res, next) => {
  try {
    const userId = req.user.id;
    const docId = req.params.id;

    const doc = req.ownedDoc || (await findOwnedDocument(docId, userId));
    if (!doc) {
      return res.status(404).json({ success: false, error: 'Documento no encontrado.' });
    }

    // Proteger cuota gratuita antes de subir a Storage
    if (process.env.NODE_ENV !== 'test') {
      const usage = await getStorageUsage(userId);
      if (usage.storage.percent >= STORAGE_HARD_QUOTA_PCT) {
        return res.status(507).json({
          success: false,
          error: 'El almacenamiento gratuito alcanzó el límite de seguridad (95%). Elimina archivos antiguos antes de subir nuevos.'
        });
      }
    }

    if (doc.file_path) {
      await deleteMedicalFile(doc.file_path);
    }

    await run('DELETE FROM documentos WHERE id = ?', [docId]);
    invalidateStorageUsageCache();

    res.json({
      success: true,
      message: 'Documento eliminado de la lista de chequeo.'
    });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  getAllDocumentos,
  toggleDocumento,
  addDocumento,
  uploadDocumentoFile,
  getDocumentoFileUrl,
  downloadDocumentoFile,
  deleteDocumentoFile,
  deleteDocumento
};
