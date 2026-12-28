export function notFound(req, res) {
  res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Route not found' } });
}

export function errorHandler(error, req, res, next) {
  if (res.headersSent) return next(error);
  const status = Number(error.statusCode || error.status) || 500;
  const safeMessage = status >= 500 ? 'An unexpected server error occurred' : error.message;
  if (process.env.NODE_ENV !== 'test') {
    console.error({ message: error.message, path: req.originalUrl, method: req.method });
  }
  res.status(status).json({
    error: {
      code: error.code || (status >= 500 ? 'INTERNAL_ERROR' : 'REQUEST_ERROR'),
      message: safeMessage
    }
  });
}
