const { query, get, run } = require('../config/database');
const { generateGoogleCalendarUrl, syncToGoogleCalendarAPI } = require('../services/calendarService');
const { deleteMedicalFile } = require('../services/storageService');

const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const TIME_REGEX = /^\d{2}:\d{2}(:\d{2})?$/;

// Obtener todas las citas del usuario con información del familiar asociado y resumen de documentos
const getCitas = async (req, res, next) => {
  try {
    const userId = req.user.id;
    const { estado, especialidad, familiar_id } = req.query;

    let sql = `
      SELECT 
        c.*,
        f.nombre AS familiar_nombre,
        f.parentesco AS familiar_parentesco,
        f.color_tag AS familiar_color,
        COUNT(d.id) AS total_documentos,
        COALESCE(SUM(CASE WHEN d.completado = 1 THEN 1 ELSE 0 END), 0) AS documentos_completados
      FROM citas c
      LEFT JOIN familiares f ON c.familiar_id = f.id
      LEFT JOIN documentos d ON c.id = d.cita_id
      WHERE c.user_id = ?
    `;

    const params = [userId];

    if (estado) {
      sql += ' AND c.estado = ?';
      params.push(estado);
    }

    if (especialidad) {
      sql += ' AND LOWER(c.especialidad) LIKE LOWER(?)';
      params.push(`%${especialidad}%`);
    }

    if (familiar_id) {
      if (familiar_id === 'titular') {
        sql += ' AND c.familiar_id IS NULL';
      } else {
        sql += ' AND c.familiar_id = ?';
        params.push(familiar_id);
      }
    }

    sql += ' GROUP BY c.id, f.id ORDER BY c.fecha ASC, c.hora ASC';

    const rawCitas = await query(sql, params);

    const citas = rawCitas.map(c => ({
      ...c,
      total_documentos: Number(c.total_documentos) || 0,
      documentos_completados: Number(c.documentos_completados) || 0,
      google_calendar_url: generateGoogleCalendarUrl(c)
    }));

    res.json({
      success: true,
      count: citas.length,
      citas
    });
  } catch (err) {
    next(err);
  }
};

// Detalle de una cita específica con información del familiar y documentos
const getCitaById = async (req, res, next) => {
  try {
    const userId = req.user.id;
    const citaId = req.params.id;

    const sql = `
      SELECT 
        c.*,
        f.nombre AS familiar_nombre,
        f.parentesco AS familiar_parentesco,
        f.color_tag AS familiar_color
      FROM citas c
      LEFT JOIN familiares f ON c.familiar_id = f.id
      WHERE c.id = ? AND c.user_id = ?
    `;

    const cita = await get(sql, [citaId, userId]);
    if (!cita) {
      return res.status(404).json({ success: false, error: 'Cita no encontrada.' });
    }

    const documentos = await query('SELECT * FROM documentos WHERE cita_id = ? ORDER BY id ASC', [citaId]);

    res.json({
      success: true,
      cita: {
        ...cita,
        google_calendar_url: generateGoogleCalendarUrl(cita),
        documentos
      }
    });
  } catch (err) {
    next(err);
  }
};

// Crear nueva cita asociando opcionalmente a un miembro del núcleo familiar
const createCita = async (req, res, next) => {
  try {
    const userId = req.user.id;
    const { familiar_id, titulo, especialidad, doctor, fecha, hora, lugar, notas, documentos, googleAccessToken } = req.body;

    const cleanTitulo = typeof titulo === 'string' ? titulo.trim() : '';
    const cleanEspecialidad = typeof especialidad === 'string' ? especialidad.trim() : '';
    const cleanDoctor = typeof doctor === 'string' ? doctor.trim() : '';
    const cleanLugar = typeof lugar === 'string' ? lugar.trim() : '';
    const cleanFecha = typeof fecha === 'string' ? fecha.trim() : '';
    const cleanHora = typeof hora === 'string' ? hora.trim() : '';

    if (!cleanTitulo || !cleanEspecialidad || !cleanDoctor || !cleanFecha || !cleanHora || !cleanLugar) {
      return res.status(400).json({
        success: false,
        error: 'Los campos (titulo, especialidad, doctor, fecha, hora, lugar) son obligatorios.'
      });
    }

    if (!DATE_REGEX.test(cleanFecha) || !TIME_REGEX.test(cleanHora)) {
      return res.status(400).json({
        success: false,
        error: 'Formato de fecha (YYYY-MM-DD) u hora (HH:mm) inválido.'
      });
    }

    // Verificar pertenencia del familiar si fue especificado
    let validFamiliar = null;
    if (familiar_id !== undefined && familiar_id !== null && familiar_id !== '') {
      const fam = await get('SELECT id, nombre, parentesco FROM familiares WHERE id = ? AND user_id = ?', [familiar_id, userId]);
      if (!fam) {
        return res.status(404).json({
          success: false,
          error: 'Miembro familiar no encontrado o no pertenece a tu cuenta.'
        });
      }
      validFamiliar = fam;
    }

    // Si se proporciona un Access Token de Google, intentar sincronización directa con Calendar API
    let google_calendar_event_id = null;
    if (googleAccessToken) {
      google_calendar_event_id = await syncToGoogleCalendarAPI(
        {
          titulo: cleanTitulo,
          especialidad: cleanEspecialidad,
          doctor: cleanDoctor,
          fecha: cleanFecha,
          hora: cleanHora,
          lugar: cleanLugar,
          notas: notas || '',
          familiar_nombre: validFamiliar?.nombre,
          familiar_parentesco: validFamiliar?.parentesco
        },
        googleAccessToken
      );
    }

    const result = await run(
      `INSERT INTO citas (user_id, familiar_id, titulo, especialidad, doctor, fecha, hora, lugar, estado, notas, google_calendar_event_id)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'Pendiente', ?, ?)`,
      [userId, validFamiliar ? validFamiliar.id : null, cleanTitulo, cleanEspecialidad, cleanDoctor, cleanFecha, cleanHora, cleanLugar, notas ? String(notas).trim() : '', google_calendar_event_id]
    );

    const citaId = result.lastID;

    // Generar documentos predeterminados si no se enviaron explícitamente
    const defaultDocs = [
      { nombre: 'Documento de Identificación (DNI/Cédula)', categoria: 'Identificación' },
      { nombre: 'Orden Médica o Remisión', categoria: 'Orden Médica' },
      { nombre: 'Exámenes o Laboratorios Previos', categoria: 'Examen' },
      { nombre: 'Carnet de Seguro/EPS', categoria: 'Requisito' }
    ];

    const docsToInsert = Array.isArray(documentos) && documentos.length > 0 ? documentos : defaultDocs;

    for (const doc of docsToInsert) {
      await run(
        'INSERT INTO documentos (cita_id, nombre, categoria, completado) VALUES (?, ?, ?, 0)',
        [citaId, typeof doc === 'string' ? doc : doc.nombre, doc.categoria || 'Requisito']
      );
    }

    const createdCita = await get(
      `SELECT c.*, f.nombre AS familiar_nombre, f.parentesco AS familiar_parentesco, f.color_tag AS familiar_color
       FROM citas c LEFT JOIN familiares f ON c.familiar_id = f.id WHERE c.id = ?`,
      [citaId]
    );
    const createdDocs = await query('SELECT * FROM documentos WHERE cita_id = ?', [citaId]);

    res.status(201).json({
      success: true,
      message: 'Cita creada exitosamente con lista de chequeo.',
      cita: {
        ...createdCita,
        google_calendar_url: generateGoogleCalendarUrl(createdCita),
        documentos: createdDocs
      }
    });
  } catch (err) {
    next(err);
  }
};

// Actualizar cita o reasignar a otro familiar / titular
const updateCita = async (req, res, next) => {
  try {
    const userId = req.user.id;
    const citaId = req.params.id;

    const existingCita = await get('SELECT * FROM citas WHERE id = ? AND user_id = ?', [citaId, userId]);
    if (!existingCita) {
      return res.status(404).json({ success: false, error: 'Cita no encontrada.' });
    }

    const { familiar_id, titulo, especialidad, doctor, fecha, hora, lugar, estado, notas } = req.body;

    const newEstado = estado !== undefined ? estado : existingCita.estado;
    if (!['Pendiente', 'Completada', 'Cancelada'].includes(newEstado)) {
      return res.status(400).json({ success: false, error: 'Estado de cita inválido.' });
    }

    // Validar y permitir actualizar familiar_id (incluyendo null para devolverla al titular)
    let nextFamiliarId = existingCita.familiar_id;
    if (Object.prototype.hasOwnProperty.call(req.body, 'familiar_id')) {
      if (familiar_id === null || familiar_id === '') {
        nextFamiliarId = null;
      } else {
        const fam = await get('SELECT id FROM familiares WHERE id = ? AND user_id = ?', [familiar_id, userId]);
        if (!fam) {
          return res.status(404).json({
            success: false,
            error: 'Miembro familiar no encontrado o no pertenece a tu cuenta.'
          });
        }
        nextFamiliarId = fam.id;
      }
    }

    const nextTitulo = titulo !== undefined ? String(titulo).trim() : existingCita.titulo;
    const nextEspecialidad = especialidad !== undefined ? String(especialidad).trim() : existingCita.especialidad;
    const nextDoctor = doctor !== undefined ? String(doctor).trim() : existingCita.doctor;
    const nextFecha = fecha !== undefined ? String(fecha).trim() : existingCita.fecha;
    const nextHora = hora !== undefined ? String(hora).trim() : existingCita.hora;
    const nextLugar = lugar !== undefined ? String(lugar).trim() : existingCita.lugar;
    const nextNotas = notas !== undefined ? String(notas).trim() : existingCita.notas;

    if (!nextTitulo || !nextEspecialidad || !nextDoctor || !nextFecha || !nextHora || !nextLugar) {
      return res.status(400).json({
        success: false,
        error: 'Los campos obligatorios de la cita no pueden quedar vacíos.'
      });
    }

    if (!DATE_REGEX.test(nextFecha) || !TIME_REGEX.test(nextHora)) {
      return res.status(400).json({
        success: false,
        error: 'Formato de fecha (YYYY-MM-DD) u hora (HH:mm) inválido.'
      });
    }

    await run(
      `UPDATE citas SET
        familiar_id = ?,
        titulo = ?,
        especialidad = ?,
        doctor = ?,
        fecha = ?,
        hora = ?,
        lugar = ?,
        estado = ?,
        notas = ?
       WHERE id = ? AND user_id = ?`,
      [nextFamiliarId, nextTitulo, nextEspecialidad, nextDoctor, nextFecha, nextHora, nextLugar, newEstado, nextNotas, citaId, userId]
    );

    const updatedCita = await get(
      `SELECT c.*, f.nombre AS familiar_nombre, f.parentesco AS familiar_parentesco, f.color_tag AS familiar_color
       FROM citas c LEFT JOIN familiares f ON c.familiar_id = f.id WHERE c.id = ?`,
      [citaId]
    );
    const documentos = await query('SELECT * FROM documentos WHERE cita_id = ?', [citaId]);

    res.json({
      success: true,
      message: 'Cita actualizada correctamente.',
      cita: {
        ...updatedCita,
        google_calendar_url: generateGoogleCalendarUrl(updatedCita),
        documentos
      }
    });
  } catch (err) {
    next(err);
  }
};

// Eliminar cita
const deleteCita = async (req, res, next) => {
  try {
    const userId = req.user.id;
    const citaId = req.params.id;

    const existingCita = await get('SELECT * FROM citas WHERE id = ? AND user_id = ?', [citaId, userId]);
    if (!existingCita) {
      return res.status(404).json({ success: false, error: 'Cita no encontrada.' });
    }

    // Limpiar archivos adjuntos en Storage antes de eliminar la cita
    const docsWithFiles = await query('SELECT file_path FROM documentos WHERE cita_id = ? AND file_path IS NOT NULL', [citaId]);
    for (const d of docsWithFiles) {
      await deleteMedicalFile(d.file_path);
    }

    await run('DELETE FROM citas WHERE id = ? AND user_id = ?', [citaId, userId]);

    res.json({
      success: true,
      message: 'Cita y sus documentos asociados eliminados exitosamente.'
    });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  getCitas,
  getCitaById,
  createCita,
  updateCita,
  deleteCita
};
