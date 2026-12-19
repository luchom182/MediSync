const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const { OAuth2Client } = require('google-auth-library');
const { get, run } = require('../config/database');
const { JWT_SECRET, invalidateTokenVersionCache } = require('../middlewares/authMiddleware');
const { checkMaxLength } = require('../middlewares/validateMiddleware');

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN_PASSWORD_LENGTH = 8;
// Hash bcrypt válido usado como comparación dummy para mitigar timing attacks en /login
const DUMMY_BCRYPT_HASH = '$2a$10$CwTycUXWue0Thq9StjUM0uJ8d7E2H0fY2cW4z9s8jK5p3nQ2mL7eG';

let googleClientInstance = null;
const getGoogleClient = () => {
  if (!googleClientInstance) {
    googleClientInstance = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);
  }
  return googleClientInstance;
};
const normalizeEmail = (email) => (typeof email === 'string' ? email.trim().toLowerCase() : '');

const signUserToken = (user) =>
  jwt.sign(
    { id: user.id, email: user.email, rol: user.rol, tv: Number(user.token_version) || 1 },
    JWT_SECRET,
    { expiresIn: '24h', algorithm: 'HS256' }
  );

// Registro de usuario tradicional
const register = async (req, res, next) => {
  try {
    const rawNombre = typeof req.body.nombre === 'string' ? req.body.nombre.trim() : '';
    const email = normalizeEmail(req.body.email);
    const password = typeof req.body.password === 'string' ? req.body.password : '';

    if (!rawNombre || !email || !password) {
      return res.status(400).json({
        success: false,
        error: 'Todos los campos (nombre, email, password) son obligatorios.'
      });
    }

    const lengthErr = checkMaxLength([
      ['nombre', rawNombre, 150],
      ['email', email, 254],
      ['password', password, 128]
    ]);
    if (lengthErr) return res.status(400).json({ success: false, error: lengthErr });

    if (!EMAIL_REGEX.test(email)) {
      return res.status(400).json({
        success: false,
        error: 'El formato del correo electrónico no es válido.'
      });
    }

    if (password.length < MIN_PASSWORD_LENGTH) {
      return res.status(400).json({
        success: false,
        error: `La contraseña debe tener al menos ${MIN_PASSWORD_LENGTH} caracteres.`
      });
    }

    const existingUser = await get('SELECT id FROM users WHERE LOWER(email) = ?', [email]);
    if (existingUser) {
      return res.status(400).json({
        success: false,
        error: 'El correo electrónico ya está registrado.'
      });
    }

    const salt = await bcrypt.genSalt(10);
    const password_hash = await bcrypt.hash(password, salt);

    const result = await run(
      'INSERT INTO users (nombre, email, password_hash, rol, token_version) VALUES (?, ?, ?, ?, 1)',
      [rawNombre, email, password_hash, 'paciente']
    );

    const newUser = await get('SELECT id, nombre, email, rol, avatar_url, token_version, created_at FROM users WHERE id = ?', [result.lastID]);
    const token = signUserToken(newUser);
    const { token_version, ...safeUser } = newUser;

    res.status(201).json({
      success: true,
      message: 'Usuario registrado exitosamente.',
      token,
      user: safeUser
    });
  } catch (err) {
    next(err);
  }
};

// Login de usuario tradicional
const login = async (req, res, next) => {
  try {
    const email = normalizeEmail(req.body.email);
    const password = typeof req.body.password === 'string' ? req.body.password : '';

    if (!email || !password) {
      return res.status(400).json({
        success: false,
        error: 'Email y contraseña son requeridos.'
      });
    }

    const lengthErr = checkMaxLength([
      ['email', email, 254],
      ['password', password, 128]
    ]);
    if (lengthErr) return res.status(400).json({ success: false, error: lengthErr });

    const user = await get('SELECT * FROM users WHERE LOWER(email) = ?', [email]);
    if (!user) {
      await bcrypt.compare(password, DUMMY_BCRYPT_HASH);
      return res.status(401).json({
        success: false,
        error: 'Credenciales inválidas.'
      });
    }

    const isMatch = await bcrypt.compare(password, user.password_hash);
    if (!isMatch) {
      return res.status(401).json({
        success: false,
        error: 'Credenciales inválidas.'
      });
    }

    const token = signUserToken(user);

    const userPayload = {
      id: user.id,
      nombre: user.nombre,
      email: user.email,
      rol: user.rol,
      avatar_url: user.avatar_url,
      created_at: user.created_at
    };

    res.json({
      success: true,
      message: 'Inicio de sesión exitoso.',
      token,
      user: userPayload
    });
  } catch (err) {
    next(err);
  }
};

// Autenticación con Google (Gmail OAuth 2.0)
const googleAuth = async (req, res, next) => {
  try {
    const { googleToken, googleUser } = req.body;
    const allowMockGoogle =
      process.env.NODE_ENV !== 'production' && process.env.ALLOW_MOCK_GOOGLE === 'true';

    let email, nombre, google_id, avatar_url;

    if (googleToken) {
      if (!process.env.GOOGLE_CLIENT_ID) {
        return res.status(500).json({
          success: false,
          error: 'Google OAuth no está configurado en el servidor (falta GOOGLE_CLIENT_ID).'
        });
      }

      try {
        const client = getGoogleClient();
        const ticket = await client.verifyIdToken({
          idToken: googleToken,
          audience: process.env.GOOGLE_CLIENT_ID
        });
        const payload = ticket.getPayload();
        if (!payload || !payload.email || payload.email_verified !== true) {
          return res.status(401).json({ success: false, error: 'Cuenta de Google no verificada.' });
        }
        email = normalizeEmail(payload.email);
        nombre = (payload.name || email.split('@')[0]).slice(0, 150);
        google_id = payload.sub;
        avatar_url = payload.picture || null;
      } catch {
        return res.status(401).json({ success: false, error: 'Token de Google inválido o expirado.' });
      }
    } else if (allowMockGoogle && googleUser && googleUser.email) {
      email = normalizeEmail(googleUser.email);
      if (!EMAIL_REGEX.test(email)) {
        return res.status(400).json({ success: false, error: 'Correo de prueba inválido.' });
      }
      nombre = (googleUser.nombre || googleUser.name || 'Usuario Gmail').trim().slice(0, 150);
      google_id = googleUser.google_id || googleUser.sub || `google_dev_${Date.now()}`;
      avatar_url = googleUser.picture || googleUser.avatar_url || null;
    } else {
      return res.status(401).json({
        success: false,
        error: 'Se requiere un token válido de Google para iniciar sesión.'
      });
    }

    let user = await get('SELECT * FROM users WHERE LOWER(email) = ? OR google_id = ?', [email, google_id]);

    if (user) {
      // Protección anti pre-hijacking: si la cuenta existía sin google_id verificado,
      // rotar password_hash y token_version para revocar cualquier contraseña previa no verificada.
      if (!user.google_id) {
        const rotatedHash = await bcrypt.hash(crypto.randomBytes(32).toString('hex'), 10);
        await run(
          `UPDATE users
           SET google_id = ?, avatar_url = COALESCE(?, avatar_url), password_hash = ?, token_version = COALESCE(token_version, 1) + 1
           WHERE id = ?`,
          [google_id, avatar_url, rotatedHash, user.id]
        );
        invalidateTokenVersionCache(user.id);
      } else if (user.google_id !== google_id) {
        return res.status(403).json({
          success: false,
          error: 'La identidad de Google no coincide con la cuenta registrada para este correo.'
        });
      } else if (avatar_url && avatar_url !== user.avatar_url) {
        await run(
          'UPDATE users SET avatar_url = ? WHERE id = ?',
          [avatar_url, user.id]
        );
        user = { ...user, avatar_url };
      }
      if (!user.google_id) {
        user = await get('SELECT id, nombre, email, rol, avatar_url, token_version, created_at FROM users WHERE id = ?', [user.id]);
      }
    } else {
      const randomPassword = await bcrypt.hash(crypto.randomBytes(32).toString('hex'), 10);
      const result = await run(
        'INSERT INTO users (nombre, email, password_hash, rol, google_id, avatar_url, token_version) VALUES (?, ?, ?, ?, ?, ?, 1)',
        [nombre, email, randomPassword, 'paciente', google_id, avatar_url]
      );
      user = await get('SELECT id, nombre, email, rol, avatar_url, token_version, created_at FROM users WHERE id = ?', [result.lastID]);
    }

    const token = signUserToken(user);
    const safeUser = {
      id: user.id,
      nombre: user.nombre,
      email: user.email,
      rol: user.rol,
      avatar_url: user.avatar_url || null,
      created_at: user.created_at
    };

    res.json({
      success: true,
      message: 'Autenticación con Google exitosa.',
      token,
      user: safeUser
    });
  } catch (err) {
    next(err);
  }
};

// Obtener perfil actual me
const getMe = async (req, res, next) => {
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

// Cerrar sesión revocando todos los JWT vigentes del usuario
const logout = async (req, res, next) => {
  try {
    const userId = req.user.id;
    await run(
      'UPDATE users SET token_version = COALESCE(token_version, 1) + 1 WHERE id = ?',
      [userId]
    );
    invalidateTokenVersionCache(userId);
    res.json({
      success: true,
      message: 'Sesión cerrada exitosamente.'
    });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  register,
  login,
  googleAuth,
  getMe,
  logout
};
