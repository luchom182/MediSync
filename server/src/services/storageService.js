const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { createClient } = require('@supabase/supabase-js');

const SUPABASE_URL = (process.env.SUPABASE_URL || '').trim();
const SUPABASE_SERVICE_ROLE_KEY = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
const BUCKET_NAME = (process.env.SUPABASE_STORAGE_BUCKET || 'documentos-medicos').trim();

const useSupabaseStorage = Boolean(SUPABASE_URL && SUPABASE_SERVICE_ROLE_KEY && process.env.NODE_ENV !== 'test');
const storageMode = useSupabaseStorage ? 'supabase' : 'local';

const supabaseAdmin = useSupabaseStorage
  ? createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
      auth: {
        persistSession: false,
        autoRefreshToken: false
      }
    })
  : null;

const LOCAL_UPLOADS_DIR = path.resolve(__dirname, '../../uploads');

const MIME_EXTENSIONS = {
  'application/pdf': '.pdf',
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp'
};

const ALLOWED_MIME_TYPES = Object.keys(MIME_EXTENSIONS);
const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB

/**
 * Verifica los primeros bytes reales (magic bytes) del archivo para evitar
 * que un archivo disfrazado pase solo por Content-Type.
 */
const hasValidMagicBytes = (buffer, mimeType) => {
  if (!Buffer.isBuffer(buffer) || buffer.length < 4) return false;
  switch (mimeType) {
    case 'application/pdf':
      return buffer.subarray(0, 5).toString('ascii') === '%PDF-';
    case 'image/jpeg':
      return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
    case 'image/png':
      return (
        buffer.length >= 8 &&
        buffer[0] === 0x89 &&
        buffer[1] === 0x50 &&
        buffer[2] === 0x4e &&
        buffer[3] === 0x47 &&
        buffer[4] === 0x0d &&
        buffer[5] === 0x0a &&
        buffer[6] === 0x1a &&
        buffer[7] === 0x0a
      );
    case 'image/webp':
      return (
        buffer.length >= 12 &&
        buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
        buffer.subarray(8, 12).toString('ascii') === 'WEBP'
      );
    default:
      return false;
  }
};

const sanitizeFileName = (originalName, mimeType) => {
  const ext = MIME_EXTENSIONS[mimeType] || path.extname(originalName || '').toLowerCase() || '';
  const base = path.basename(originalName || 'documento', path.extname(originalName || ''))
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/[^a-zA-Z0-9._\- ]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 80) || 'documento';
  return `${base}${ext}`;
};

const ensureLocalDir = async (dirPath) => {
  await fs.promises.mkdir(dirPath, { recursive: true });
};

const resolveSafeLocalPath = (relativeKey) => {
  const normalized = path.normalize(relativeKey).replace(/^(\.\.[/\\])+/, '');
  const fullPath = path.resolve(LOCAL_UPLOADS_DIR, normalized);
  if (!fullPath.startsWith(LOCAL_UPLOADS_DIR + path.sep)) {
    throw new Error('Ruta de archivo inválida.');
  }
  return fullPath;
};

/**
 * Lee los primeros N bytes de un archivo en disco para validar magic bytes
 * sin cargar archivos grandes o inválidos en RAM.
 */
const readFileHeaderBytes = async (filePath, length = 16) => {
  const handle = await fs.promises.open(filePath, 'r');
  try {
    const headerBuf = Buffer.alloc(length);
    const { bytesRead } = await handle.read(headerBuf, 0, length, 0);
    return headerBuf.subarray(0, bytesRead);
  } finally {
    await handle.close();
  }
};

/**
 * Sube una foto o PDF médico al bucket privado de Supabase Storage
 * (o a server/uploads/ privado en modo local).
 * Soporta filePath (multer.diskStorage en tmpdir) o buffer en memoria.
 */
const uploadMedicalFile = async ({ userId, citaId, docId, filePath, buffer, originalName, mimeType }) => {
  const ext = MIME_EXTENSIONS[mimeType];
  if (!ext) {
    const err = new Error('Tipo de archivo no permitido. Solo PDF, JPG, PNG o WEBP.');
    err.statusCode = 400;
    throw err;
  }

  let headerBuffer = buffer;
  let fileSize = Buffer.isBuffer(buffer) ? buffer.length : 0;

  if (filePath) {
    const stat = await fs.promises.stat(filePath);
    fileSize = stat.size;
    headerBuffer = await readFileHeaderBytes(filePath, 16);
  }

  if (!hasValidMagicBytes(headerBuffer, mimeType)) {
    const err = new Error('El contenido del archivo no coincide con un PDF o imagen válida.');
    err.statusCode = 400;
    throw err;
  }

  const uniqueId = crypto.randomBytes(8).toString('hex');
  const objectKey = `user_${userId}/cita_${citaId}/doc_${docId}_${Date.now()}_${uniqueId}${ext}`;
  const safeDisplayName = sanitizeFileName(originalName, mimeType);

  if (useSupabaseStorage) {
    const stream = filePath ? fs.createReadStream(filePath) : null;
    if (stream) {
      stream.on('error', () => {});
    }
    try {
      const payload = stream || buffer;
      const { error } = await supabaseAdmin.storage
        .from(BUCKET_NAME)
        .upload(objectKey, payload, {
          contentType: mimeType,
          upsert: false,
          duplex: 'half'
        });

      if (error) {
        console.error('[SUPABASE STORAGE UPLOAD ERROR]:', error.message);
        const err = new Error('No se pudo subir el archivo a Supabase Storage.');
        err.statusCode = 502;
        throw err;
      }

      return {
        file_path: objectKey,
        file_name: safeDisplayName,
        file_mime: mimeType,
        file_size: fileSize
      };
    } finally {
      if (stream && !stream.destroyed) {
        stream.destroy();
      }
    }
  }

  // Respaldo privado local en desarrollo/pruebas
  const fullPath = resolveSafeLocalPath(objectKey);
  await ensureLocalDir(path.dirname(fullPath));
  if (filePath) {
    await fs.promises.copyFile(filePath, fullPath);
  } else {
    await fs.promises.writeFile(fullPath, buffer);
  }

  return {
    file_path: objectKey,
    file_name: safeDisplayName,
    file_mime: mimeType,
    file_size: fileSize
  };
};

/**
 * Genera acceso temporal seguro al archivo médico:
 * - Supabase Storage: URL firmada válida por 60 segundos.
 * - Local: ruta física validada para transmitir vía endpoint autenticado.
 */
const getMedicalFileAccess = async (objectKey, fileName = null) => {
  if (!objectKey) return null;

  if (useSupabaseStorage) {
    const options = fileName ? { download: fileName } : { download: true };
    const { data, error } = await supabaseAdmin.storage
      .from(BUCKET_NAME)
      .createSignedUrl(objectKey, 60, options);

    if (error || !data?.signedUrl) {
      console.error('[SUPABASE SIGNED URL ERROR]:', error?.message);
      const err = new Error('No se pudo generar el enlace seguro del archivo.');
      err.statusCode = 502;
      throw err;
    }

    return { mode: 'signed_url', url: data.signedUrl };
  }

  const fullPath = resolveSafeLocalPath(objectKey);
  try {
    await fs.promises.access(fullPath, fs.constants.R_OK);
  } catch {
    return null;
  }

  return { mode: 'local', absolutePath: fullPath };
};

/**
 * Elimina múltiples archivos médicos en lote (una sola llamada a Supabase Storage).
 */
const deleteMedicalFiles = async (objectKeys = []) => {
  const keys = Array.from(new Set((objectKeys || []).filter(Boolean)));
  if (keys.length === 0) return;

  try {
    if (useSupabaseStorage) {
      const { error } = await supabaseAdmin.storage
        .from(BUCKET_NAME)
        .remove(keys);
      if (error) {
        console.warn('[SUPABASE STORAGE BATCH DELETE WARNING]:', error.message);
      }
      return;
    }

    await Promise.all(
      keys.map(async (objectKey) => {
        try {
          const fullPath = resolveSafeLocalPath(objectKey);
          await fs.promises.unlink(fullPath);
        } catch (err) {
          if (err?.code !== 'ENOENT') {
            console.warn('[STORAGE CLEANUP WARNING]:', err.message);
          }
        }
      })
    );
  } catch (err) {
    console.warn('[STORAGE BATCH CLEANUP WARNING]:', err.message);
  }
};

/**
 * Elimina un archivo médico del bucket privado o disco local.
 */
const deleteMedicalFile = async (objectKey) => {
  if (!objectKey) return;
  await deleteMedicalFiles([objectKey]);
};

module.exports = {
  storageMode,
  BUCKET_NAME,
  ALLOWED_MIME_TYPES,
  MAX_FILE_SIZE_BYTES,
  uploadMedicalFile,
  getMedicalFileAccess,
  deleteMedicalFile,
  deleteMedicalFiles
};
