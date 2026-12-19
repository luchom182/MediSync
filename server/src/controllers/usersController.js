const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { get, run } = require('../config/database');
const { JWT_SECRET, invalidateTokenVersionCache } = require('../middlewares/authMiddleware');
const { checkMaxLength } = require('../middlewares/validateMiddleware');
const { getStorageUsage } = require('../services/usageService');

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
    const existing = await get('SELECT id, nombre, email, rol, password_hash, token_version FROM users WHERE id = ?', [userId]);
    if (!existing) {
      return res.status(404).json({ success: false, error: 'Usuario no encontrado.' });
    }

    const nextNombre = req.body.nombre !== undefined ? String(req.body.nombre).trim() : existing.nombre;
    const password = typeof req.body.password === 'string' ? req.body.password : '';
    const currentPassword = typeof req.body.currentPassword === 'string' ? req.body.currentPassword : '';

    if (!nextNombre) {
      return res.status(400).json({ success: false, error: 'El nombre no puede quedar vacío.' });
    }

    const lengthErr = checkMaxLength([
      ['nombre', nextNombre, 150],
      ['password', password, 128],
      ['currentPassword', currentPassword, 128]
    ]);
    if (lengthErr) return res.status(400).json({ success: false, error: lengthErr });

    let newToken = null;
    if (password) {
      if (!currentPassword) {
        return res.status(400).json({
          success: false,
          error: 'Debes ingresar tu contraseña actual para cambiar la contraseña.'
        });
      }

      const isCurrentValid = await bcrypt.compare(currentPassword, existing.password_hash);
      if (!isCurrentValid) {
        return res.status(401).json({
          success: false,
          error: 'La contraseña actual es incorrecta.'
        });
      }

      if (password.length < MIN_PASSWORD_LENGTH) {
        return res.status(400).json({
          success: false,
          error: `La nueva contraseña debe tener al menos ${MIN_PASSWORD_LENGTH} caracteres.`
        });
      }
      const salt = await bcrypt.genSalt(10);
      const password_hash = await bcrypt.hash(password, salt);
      const nextVersion = (Number(existing.token_version) || 1) + 1;
      await run(
        'UPDATE users SET nombre = ?, password_hash = ?, token_version = ? WHERE id = ?',
        [nextNombre, password_hash, nextVersion, userId]
      );
      invalidateTokenVersionCache(userId);
      // Emitir nuevo token para la sesión actual mientras las demás sesiones quedan revocadas
      newToken = jwt.sign(
        { id: existing.id, email: existing.email, rol: existing.rol, tv: nextVersion },
        JWT_SECRET,
        { expiresIn: '24h', algorithm: 'HS256' }
      );
    } else {
      await run('UPDATE users SET nombre = ? WHERE id = ?', [nextNombre, userId]);
    }

    const updatedUser = await get('SELECT id, nombre, email, rol, avatar_url, created_at FROM users WHERE id = ?', [userId]);

    res.json({
      success: true,
      message: password
        ? 'Perfil y contraseña actualizados. Las demás sesiones han sido cerradas.'
        : 'Perfil actualizado exitosamente.',
      user: updatedUser,
      ...(newToken ? { token: newToken } : {})
    });
  } catch (err) {
    next(err);
  }
};

const getStorageUsageHandler = async (req, res, next) => {
  try {
    const usage = await getStorageUsage(req.user.id);
    res.json({ success: true, usage });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  getProfile,
  updateProfile,
  getStorageUsageHandler
};
