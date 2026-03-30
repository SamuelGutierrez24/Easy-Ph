function errorHandler(err, req, res, _next) {
  console.error('Error:', err.message);
  console.error(err.stack);

  if (err.code === '23505') {
    return res.status(409).json({ error: 'El registro ya existe' });
  }

  if (err.code === '23503') {
    return res.status(400).json({ error: 'Referencia inválida' });
  }

  res.status(err.status || 500).json({
    error: err.message || 'Error interno del servidor',
  });
}

module.exports = { errorHandler };
