const jwt = require('jsonwebtoken');
const { getEnvConfig } = require('../config/env');

/**
 * Verifies the Bearer JWT from the Authorization header and populates `req.user`.
 */
function authenticate(req, res, next) {
  const authorization = req.header('authorization');
  const match = typeof authorization === 'string' ? authorization.match(/^Bearer\s+(.+)$/i) : null;
  const token = match?.[1]?.trim() || null;

  if (!token) {
    return res.status(401).json({ error: 'Authentication is required.', code: 'UNAUTHORIZED' });
  }

  try {
    const { jwtSecret } = getEnvConfig();
    const payload = jwt.verify(token, jwtSecret);
    if (!payload?.sub || !payload?.email) {
      return res.status(401).json({ error: 'Your session is invalid or has expired.', code: 'INVALID_TOKEN' });
    }
    req.user = { id: payload.sub, email: payload.email };
    return next();
  } catch {
    return res.status(401).json({ error: 'Your session is invalid or has expired.', code: 'INVALID_TOKEN' });
  }
}

module.exports = { authenticate };
