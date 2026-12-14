const { tooManyRequests } = require('../utils/errors');

/**
 * Applies standard defensive HTTP security headers.
 */
function securityHeaders(req, res, next) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('X-DNS-Prefetch-Control', 'off');
  next();
}

/**
 * Creates a lightweight sliding-window in-memory rate limiter per IP + route prefix.
 */
function createRateLimiter({ windowMs = 60_000, max = 60, message = 'Too many requests. Please wait a moment and try again.' } = {}) {
  const hits = new Map();

  return function rateLimit(req, res, next) {
    const now = Date.now();
    const key = `${req.ip || 'unknown'}:${req.baseUrl || req.path}`;
    const timestamps = (hits.get(key) || []).filter((ts) => now - ts < windowMs);

    if (timestamps.length >= max) {
      return next(tooManyRequests(message));
    }

    timestamps.push(now);
    hits.set(key, timestamps);

    if (hits.size > 5000) {
      for (const [entryKey, entryTimestamps] of hits.entries()) {
        if (!entryTimestamps.some((ts) => now - ts < windowMs)) {
          hits.delete(entryKey);
        }
      }
    }

    return next();
  };
}

module.exports = { securityHeaders, createRateLimiter };
