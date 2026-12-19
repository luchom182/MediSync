const { query, get, run } = require('../config/database');
const { checkMaxLength } = require('../middlewares/validateMiddleware');

const HEX_COLOR_REGEX = /^#[0-9a-fA-F]{6}$/;
const DEFAULT_COLORS = ['#6366f1', '#ec4899', '#10b981', '#f59e0b', '#06b6d4', '#8b5cf6'];

// Obtener todos los familiares del usuario autenticado
const getFamiliares = async (req, res, next) => {
  try {
    const userId = req.user.id;
    const familiares = await query(
      'SELECT * FROM familiares WHERE user_id = ? ORDER BY created_at ASC',
      [userId]
    );

    res.json({
      success: true,
      count: familiares.length,
      familiares
    });
  } catch (err) {
    next(err);
  }
};

// Crear un nuevo miembro del núcleo familiar
const createFamiliar = async (req, res, next) => {
  try {
    const userId = req.user.id;
    const nombre = typeof req.body.nombre === 'string' ? req.body.nombre.trim() : '';
    const parentesco = typeof req.body.parentesco === 'string' ? req.body.parentesco.trim() : '';
    const documento_identidad = typeof req.body.documento_identidad === 'string' ? req.body.documento_identidad.trim() : '';
    const { color_tag } = req.body;

    if (!nombre || !parentesco) {
      return res.status(400).json({
        success: false,
        error: 'El nombre y el parentesco (Madre, Cónyuge, Hijo/a, etc.) son obligatorios.'
      });
    }

    const lengthErr = checkMaxLength([
      ['nombre', nombre, 150],
      ['parentesco', parentesco, 60],
      ['documento_identidad', documento_identidad, 50]
    ]);
    if (lengthErr) return res.status(400).json({ success: false, error: lengthErr });

    const chosenColor = (typeof color_tag === 'string' && HEX_COLOR_REGEX.test(color_tag))
      ? color_tag
      : DEFAULT_COLORS[Math.floor(Math.random() * DEFAULT_COLORS.length)];

    const result = await run(
      'INSERT INTO familiares (user_id, nombre, parentesco, documento_identidad, color_tag) VALUES (?, ?, ?, ?, ?)',
      [userId, nombre, parentesco, documento_identidad, chosenColor]
    );

    const newFamiliar = await get('SELECT * FROM familiares WHERE id = ?', [result.lastID]);

    res.status(201).json({
      success: true,
      message: 'Miembro familiar agregado exitosamente.',
      familiar: newFamiliar
    });
  } catch (err) {
    next(err);
  }
};

// Actualizar información de un familiar
const updateFamiliar = async (req, res, next) => {
  try {
    const userId = req.user.id;
    const familiarId = req.params.id;

    const existing = await get('SELECT * FROM familiares WHERE id = ? AND user_id = ?', [familiarId, userId]);
    if (!existing) {
      return res.status(404).json({ success: false, error: 'Miembro familiar no encontrado.' });
    }

    const nextNombre = req.body.nombre !== undefined ? String(req.body.nombre).trim() : existing.nombre;
    const nextParentesco = req.body.parentesco !== undefined ? String(req.body.parentesco).trim() : existing.parentesco;
    const nextDocumento = req.body.documento_identidad !== undefined ? String(req.body.documento_identidad).trim() : existing.documento_identidad;
    const nextColor = (typeof req.body.color_tag === 'string' && HEX_COLOR_REGEX.test(req.body.color_tag))
      ? req.body.color_tag
      : existing.color_tag;

    if (!nextNombre || !nextParentesco) {
      return res.status(400).json({
        success: false,
        error: 'El nombre y el parentesco no pueden quedar vacíos.'
      });
    }

    const updateLengthErr = checkMaxLength([
      ['nombre', nextNombre, 150],
      ['parentesco', nextParentesco, 60],
      ['documento_identidad', nextDocumento, 50]
    ]);
    if (updateLengthErr) return res.status(400).json({ success: false, error: updateLengthErr });

    await run(
      `UPDATE familiares SET
        nombre = ?,
        parentesco = ?,
        documento_identidad = ?,
        color_tag = ?
       WHERE id = ? AND user_id = ?`,
      [nextNombre, nextParentesco, nextDocumento, nextColor, familiarId, userId]
    );

    const updated = await get('SELECT * FROM familiares WHERE id = ?', [familiarId]);

    res.json({
      success: true,
      message: 'Información de familiar actualizada.',
      familiar: updated
    });
  } catch (err) {
    next(err);
  }
};

// Eliminar un familiar
const deleteFamiliar = async (req, res, next) => {
  try {
    const userId = req.user.id;
    const familiarId = req.params.id;

    const existing = await get('SELECT * FROM familiares WHERE id = ? AND user_id = ?', [familiarId, userId]);
    if (!existing) {
      return res.status(404).json({ success: false, error: 'Miembro familiar no encontrado.' });
    }

    await run('DELETE FROM familiares WHERE id = ? AND user_id = ?', [familiarId, userId]);

    res.json({
      success: true,
      message: 'Miembro familiar eliminado.'
    });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  getFamiliares,
  createFamiliar,
  updateFamiliar,
  deleteFamiliar
};
