const POSITIVE_INT_REGEX = /^[1-9]\d{0,15}$/;

const validateNumericId = (paramName = 'id') => (req, res, next) => {
  const raw = String(req.params[paramName] ?? '');
  if (!POSITIVE_INT_REGEX.test(raw)) {
    return res.status(400).json({
      success: false,
      error: `Identificador '${paramName}' inválido.`
    });
  }
  next();
};

const checkMaxLength = (fields) => {
  for (const [label, value, max] of fields) {
    if (typeof value === 'string' && value.length > max) {
      return `El campo '${label}' supera el máximo permitido de ${max} caracteres.`;
    }
  }
  return null;
};

module.exports = {
  POSITIVE_INT_REGEX,
  validateNumericId,
  checkMaxLength
};
