const crypto = require('node:crypto');

/**
 * Attaches a correlation request ID to every request and response.
 */
function requestContext(req, res, next) {
  const incoming = req.header('x-request-id');
  const id = typeof incoming === 'string' && incoming.trim() ? incoming.trim().slice(0, 64) : crypto.randomUUID();
  req.id = id;
  res.setHeader('X-Request-Id', id);
  next();
}

module.exports = { requestContext };
