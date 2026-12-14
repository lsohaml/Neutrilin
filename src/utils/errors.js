/**
 * Operational application error with HTTP status code, machine code, and optional details.
 */
class AppError extends Error {
  constructor(status, message, { code = 'APP_ERROR', details } = {}) {
    super(message);
    this.name = 'AppError';
    this.status = status;
    this.code = code;
    if (details !== undefined) {
      this.details = details;
    }
  }
}

function badRequest(message, details) {
  return new AppError(400, message, { code: 'VALIDATION_ERROR', details });
}

function unauthorized(message = 'Authentication is required.') {
  return new AppError(401, message, { code: 'UNAUTHORIZED' });
}

function conflict(message) {
  return new AppError(409, message, { code: 'CONFLICT' });
}

function notFoundError(message) {
  return new AppError(404, message, { code: 'NOT_FOUND' });
}

function unprocessable(message) {
  return new AppError(422, message, { code: 'UNPROCESSABLE_ENTITY' });
}

function tooManyRequests(message) {
  return new AppError(429, message, { code: 'RATE_LIMITED' });
}

function serviceUnavailable(message) {
  return new AppError(503, message, { code: 'SERVICE_UNAVAILABLE' });
}

module.exports = {
  AppError,
  badRequest,
  unauthorized,
  conflict,
  notFoundError,
  unprocessable,
  tooManyRequests,
  serviceUnavailable,
};
