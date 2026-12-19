const jwt = require('jsonwebtoken');

const isProd = process.env.NODE_ENV === 'production';

if (isProd && !process.env.JWT_SECRET) {
  throw new Error('CRITICAL: JWT_SECRET es obligatorio en producción.');
}

if (!process.env.JWT_SECRET && process.env.NODE_ENV !== 'test') {
  console.warn('[SECURITY WARNING] JWT_SECRET no definido en .env; usando clave temporal de desarrollo.');
}

const JWT_SECRET = process.env.JWT_SECRET || 'medisync_dev_fallback_secret_not_for_prod';

const verifyToken = (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({
      success: false,
      error: 'Acceso no autorizado. Token JWT requerido.'
    });
  }

  const token = authHeader.split(' ')[1];

  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    req.user = decoded;
    next();
  } catch (err) {
    return res.status(401).json({
      success: false,
      error: 'Token inválido o expirado.'
    });
  }
};

module.exports = {
  verifyToken,
  JWT_SECRET
};
