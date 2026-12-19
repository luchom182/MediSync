const bcrypt = require('bcryptjs');
const { get, run } = require('../config/database');

const MIN_PASSWORD_LENGTH = 8;

const getProfile = async (req, res, next) => {
  try {
    const user = await get('SELECT id, nombre, email, rol, avatar_url, created_at FROM users WHERE id = ?', [req.user.id]);
    if (!user) {
      return res.status(404).json({ success: false, error: 'Usuario no encontrado.' });
    }
    res.json({ success: true, user });
  } catch (err) {
    next(err);
  }
};

const updateProfile = async (req, res, next) => {
  try {
    const userId = req.user.id;
    const existing = await get('SELECT id, nombre FROM users WHERE id = ?', [userId]);
    if (!existing) {
      return res.status(404).json({ success: false, error: 'Usuario no encontrado.' });
    }

    const nextNombre = req.body.nombre !== undefined ? String(req.body.nombre).trim() : existing.nombre;
    const password = typeof req.body.password === 'string' ? req.body.password : '';

    if (!nextNombre) {
      return res.status(400).json({ success: false, error: 'El nombre no puede quedar vacío.' });
    }

    if (password) {
      if (password.length < MIN_PASSWORD_LENGTH) {
        return res.status(400).json({
          success: false,
          error: `La nueva contraseña debe tener al menos ${MIN_PASSWORD_LENGTH} caracteres.`
        });
      }
      const salt = await bcrypt.genSalt(10);
      const password_hash = await bcrypt.hash(password, salt);
      await run('UPDATE users SET nombre = ?, password_hash = ? WHERE id = ?', [nextNombre, password_hash, userId]);
    } else {
      await run('UPDATE users SET nombre = ? WHERE id = ?', [nextNombre, userId]);
    }

    const updatedUser = await get('SELECT id, nombre, email, rol, avatar_url, created_at FROM users WHERE id = ?', [userId]);

    res.json({
      success: true,
      message: 'Perfil actualizado exitosamente.',
      user: updatedUser
    });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  getProfile,
  updateProfile
};
