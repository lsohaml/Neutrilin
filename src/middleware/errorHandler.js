const { AppError } = require('../utils/errors');

function notFound(req, res) {
  res.status(404).json({
    error: `No route found for ${req.method} ${req.path}`,
    code: 'NOT_FOUND',
  });
}

function errorHandler(error, req, res, next) { // eslint-disable-line no-unused-vars
  if (error instanceof AppError) {
    const body = { error: error.message, code: error.code };
    if (error.details !== undefined) body.details = error.details;
    return res.status(error.status).json(body);
  }

  if (error?.type === 'entity.parse.failed' || (error instanceof SyntaxError && error.status === 400)) {
    return res.status(400).json({ error: 'Request body must be valid JSON.', code: 'INVALID_JSON' });
  }

  if (error?.type === 'entity.too.large') {
    return res.status(413).json({ error: 'Request body is too large. Food photos must be smaller than 4 MB.', code: 'PAYLOAD_TOO_LARGE' });
  }

  if (error?.code === 'P2002') {
    return res.status(409).json({ error: 'A record with those details already exists.', code: 'CONFLICT' });
  }

  if (error?.code === 'P2025') {
    return res.status(404).json({ error: 'The requested record could not be found.', code: 'NOT_FOUND' });
  }

  if (error?.status && error.status < 500) {
    return res.status(error.status).json({ error: error.message || 'Request failed.' });
  }

  console.error(`[${req.id || 'no-request-id'}] Unhandled error on ${req.method} ${req.originalUrl}:`, error);
  return res.status(error?.status || 500).json({
    error: error?.status && error.status < 500 ? error.message : 'An unexpected server error occurred.',
    code: 'INTERNAL_ERROR',
    requestId: req.id,
  });
}

module.exports = { notFound, errorHandler };
