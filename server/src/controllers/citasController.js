const { query, get, run } = require('../config/database');
const { generateGoogleCalendarUrl } = require('../services/calendarService');
const { deleteMedicalFile } = require('../services/storageService');
const { checkMaxLength } = require('../middlewares/validateMiddleware');

const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const TIME_REGEX = /^\d{2}:\d{2}(:\d{2})?$/;
const VALID_ESTADOS = ['Por agendar', 'Pendiente', 'Completada', 'Cancelada'];
const VALID_TIPOS = ['Consulta', 'Examen', 'Control', 'Procedimiento'];

// Obtener todas las citas del usuario con información del familiar asociado y resumen de documentos
const getCitas = async (req, res, next) => {
  try {
    const userId = req.user.id;
    const { estado, tipo, especialidad, familiar_id } = req.query;

    let sql = `
      SELECT 
        c.*,
        f.nombre AS familiar_nombre,
        f.parentesco AS familiar_parentesco,
        f.color_tag AS familiar_color,
        COUNT(d.id) AS total_documentos,
        COALESCE(SUM(CASE WHEN d.completado = 1 THEN 1 ELSE 0 END), 0) AS documentos_completados,
        COALESCE(SUM(CASE WHEN d.file_path IS NOT NULL THEN 1 ELSE 0 END), 0) AS archivos_adjuntos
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

    if (tipo) {
      sql += ' AND c.tipo = ?';
      params.push(tipo);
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

    sql += `
      GROUP BY c.id, f.id
      ORDER BY
        CASE WHEN c.fecha = '' OR c.fecha IS NULL THEN 1 ELSE 0 END ASC,
        c.fecha ASC,
        c.hora ASC
    `;

    const rawCitas = await query(sql, params);

    const citas = rawCitas.map(c => ({
      ...c,
      tipo: c.tipo || 'Consulta',
      total_documentos: Number(c.total_documentos) || 0,
      documentos_completados: Number(c.documentos_completados) || 0,
      archivos_adjuntos: Number(c.archivos_adjuntos) || 0,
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
        tipo: cita.tipo || 'Consulta',
        google_calendar_url: generateGoogleCalendarUrl(cita),
        documentos
      }
    });
  } catch (err) {
    next(err);
  }
};

// Crear nueva cita (soporta tipo y estado 'Por agendar' con fecha/hora opcionales)
const createCita = async (req, res, next) => {
  try {
    const userId = req.user.id;
    const {
      familiar_id,
      tipo,
      titulo,
      especialidad,
      doctor,
      fecha,
      hora,
      lugar,
      estado,
      notas,
      documentos,
      googleAccessToken
    } = req.body;

    const cleanTipo = typeof tipo === 'string' && tipo.trim() ? tipo.trim() : 'Consulta';
    if (!VALID_TIPOS.includes(cleanTipo)) {
      return res.status(400).json({
        success: false,
        error: `Tipo inválido. Debe ser uno de: ${VALID_TIPOS.join(', ')}.`
      });
    }

    const cleanEstado = typeof estado === 'string' && estado.trim() ? estado.trim() : 'Pendiente';
    if (!VALID_ESTADOS.includes(cleanEstado)) {
      return res.status(400).json({
        success: false,
        error: `Estado inválido. Debe ser uno de: ${VALID_ESTADOS.join(', ')}.`
      });
    }

    const cleanTitulo = typeof titulo === 'string' ? titulo.trim() : '';
    const cleanEspecialidad = typeof especialidad === 'string' ? especialidad.trim() : '';
    const cleanDoctor = typeof doctor === 'string' ? doctor.trim() : '';
    const cleanLugar = typeof lugar === 'string' ? lugar.trim() : '';
    const cleanFecha = typeof fecha === 'string' ? fecha.trim() : '';
    const cleanHora = typeof hora === 'string' ? hora.trim() : '';
    const cleanNotas = notas ? String(notas).trim() : '';

    if (!cleanTitulo || !cleanEspecialidad) {
      return res.status(400).json({
        success: false,
        error: 'El título y la especialidad son obligatorios.'
      });
    }

    const lengthErr = checkMaxLength([
      ['titulo', cleanTitulo, 200],
      ['especialidad', cleanEspecialidad, 100],
      ['doctor', cleanDoctor, 150],
      ['lugar', cleanLugar, 250],
      ['notas', cleanNotas, 2000]
    ]);
    if (lengthErr) return res.status(400).json({ success: false, error: lengthErr });

    // Si NO está en 'Por agendar', exigir fecha, hora y lugar
    if (cleanEstado !== 'Por agendar') {
      if (!cleanFecha || !cleanHora || !cleanLugar) {
        return res.status(400).json({
          success: false,
          error: 'Para una cita programada, fecha, hora y lugar son obligatorios.'
        });
      }
    }

    if (cleanFecha && !DATE_REGEX.test(cleanFecha)) {
      return res.status(400).json({ success: false, error: 'Formato de fecha inválido (YYYY-MM-DD).' });
    }
    if (cleanHora && !TIME_REGEX.test(cleanHora)) {
      return res.status(400).json({ success: false, error: 'Formato de hora inválido (HH:mm).' });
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

    const result = await run(
      `INSERT INTO citas (user_id, familiar_id, tipo, titulo, especialidad, doctor, fecha, hora, lugar, estado, notas, google_calendar_event_id)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        userId,
        validFamiliar ? validFamiliar.id : null,
        cleanTipo,
        cleanTitulo,
        cleanEspecialidad,
        cleanDoctor,
        cleanFecha,
        cleanHora,
        cleanLugar,
        cleanEstado,
        cleanNotas,
        null
      ]
    );

    const citaId = result.lastID;

    // Generar checklist predeterminado según tipo de cita
    const defaultDocs = cleanTipo === 'Examen'
      ? [
          { nombre: 'Documento de Identificación (Cédula / TI)', categoria: 'Identificación' },
          { nombre: 'Orden Médica / Autorización EPS', categoria: 'Orden Médica' },
          { nombre: 'Resultados del Examen', categoria: 'Resultado' }
        ]
      : [
          { nombre: 'Documento de Identificación (Cédula / TI)', categoria: 'Identificación' },
          { nombre: 'Orden Médica o Remisión', categoria: 'Orden Médica' },
          { nombre: 'Exámenes o Laboratorios Previos', categoria: 'Examen' },
          { nombre: 'Historia Clínica / Resumen', categoria: 'Historia Clínica' }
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
      message: 'Registro creado exitosamente con lista de chequeo.',
      cita: {
        ...createdCita,
        tipo: createdCita.tipo || 'Consulta',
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

    const { familiar_id, tipo, titulo, especialidad, doctor, fecha, hora, lugar, estado, notas } = req.body;

    const newEstado = estado !== undefined ? estado : existingCita.estado;
    if (!VALID_ESTADOS.includes(newEstado)) {
      return res.status(400).json({ success: false, error: 'Estado de cita inválido.' });
    }

    const nextTipo = tipo !== undefined ? String(tipo).trim() : (existingCita.tipo || 'Consulta');
    if (!VALID_TIPOS.includes(nextTipo)) {
      return res.status(400).json({ success: false, error: 'Tipo de cita inválido.' });
    }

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
    const nextDoctor = doctor !== undefined ? String(doctor).trim() : (existingCita.doctor || '');
    const nextFecha = fecha !== undefined ? String(fecha).trim() : (existingCita.fecha || '');
    const nextHora = hora !== undefined ? String(hora).trim() : (existingCita.hora || '');
    const nextLugar = lugar !== undefined ? String(lugar).trim() : (existingCita.lugar || '');
    const nextNotas = notas !== undefined ? String(notas).trim() : (existingCita.notas || '');

    if (!nextTitulo || !nextEspecialidad) {
      return res.status(400).json({
        success: false,
        error: 'El título y la especialidad no pueden quedar vacíos.'
      });
    }

    const updateLengthErr = checkMaxLength([
      ['titulo', nextTitulo, 200],
      ['especialidad', nextEspecialidad, 100],
      ['doctor', nextDoctor, 150],
      ['lugar', nextLugar, 250],
      ['notas', nextNotas, 2000]
    ]);
    if (updateLengthErr) return res.status(400).json({ success: false, error: updateLengthErr });

    if (newEstado !== 'Por agendar' && (!nextFecha || !nextHora || !nextLugar)) {
      return res.status(400).json({
        success: false,
        error: 'Fecha, hora y lugar son obligatorios cuando la cita no está "Por agendar".'
      });
    }

    if (nextFecha && !DATE_REGEX.test(nextFecha)) {
      return res.status(400).json({ success: false, error: 'Formato de fecha inválido (YYYY-MM-DD).' });
    }
    if (nextHora && !TIME_REGEX.test(nextHora)) {
      return res.status(400).json({ success: false, error: 'Formato de hora inválido (HH:mm).' });
    }

    await run(
      `UPDATE citas SET
        familiar_id = ?,
        tipo = ?,
        titulo = ?,
        especialidad = ?,
        doctor = ?,
        fecha = ?,
        hora = ?,
        lugar = ?,
        estado = ?,
        notas = ?
       WHERE id = ? AND user_id = ?`,
      [nextFamiliarId, nextTipo, nextTitulo, nextEspecialidad, nextDoctor, nextFecha, nextHora, nextLugar, newEstado, nextNotas, citaId, userId]
    );

    const updatedCita = await get(
      `SELECT c.*, f.nombre AS familiar_nombre, f.parentesco AS familiar_parentesco, f.color_tag AS familiar_color
       FROM citas c LEFT JOIN familiares f ON c.familiar_id = f.id WHERE c.id = ?`,
      [citaId]
    );
    const documentos = await query('SELECT * FROM documentos WHERE cita_id = ? ORDER BY id ASC', [citaId]);

    res.json({
      success: true,
      message: 'Cita actualizada correctamente.',
      cita: {
        ...updatedCita,
        tipo: updatedCita.tipo || 'Consulta',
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
