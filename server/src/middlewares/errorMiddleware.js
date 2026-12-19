const errorHandler = (err, req, res, next) => {
  const isProd = process.env.NODE_ENV === 'production';
  const statusCode = err?.statusCode || 500;

  if (isProd) {
    console.error(`[SERVER ERROR] ${statusCode} ${req?.method || ''} ${req?.originalUrl || ''}: ${err?.message || 'Unknown error'}`);
  } else {
    console.error('[SERVER ERROR]:', err);
  }

  if (err && err.code === 'LIMIT_FILE_SIZE') {
    return res.status(400).json({
      success: false,
      error: 'El archivo supera el tamaño máximo permitido de 10 MB.'
    });
  }

  const message =
    isProd && statusCode >= 500
      ? 'Error interno del servidor.'
      : err.message || 'Error interno del servidor.';

  res.status(statusCode).json({
    success: false,
    error: message,
    stack: process.env.NODE_ENV === 'development' ? err.stack : undefined
  });
};

module.exports = errorHandler;
