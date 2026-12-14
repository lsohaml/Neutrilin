const { z } = require('zod');
const { badRequest } = require('./errors');

/**
 * Formats Zod issues into a consistent fieldErrors + formErrors payload.
 */
function formatZodIssues(error) {
  const fieldErrors = {};
  const formErrors = [];

  for (const issue of error.issues) {
    const path = issue.path.length ? issue.path.join('.') : null;
    if (path) {
      if (!fieldErrors[path]) fieldErrors[path] = [];
      fieldErrors[path].push(issue.message);
    } else {
      formErrors.push(issue.message);
    }
  }

  return { fieldErrors, formErrors };
}

/**
 * Parses an untrusted input payload with a Zod schema.
 * Throws a structured 400 AppError on validation failure.
 */
function parseWithSchema(schema, payload, fallbackMessage) {
  const result = schema.safeParse(payload ?? {});
  if (result.success) return result.data;

  const details = formatZodIssues(result.error);
  const firstIssue = result.error.issues[0]?.message;
  throw badRequest(fallbackMessage || firstIssue || 'Invalid request data.', details);
}

/**
 * Legacy helper for controllers that catch ZodError manually.
 */
function validationError(res, error, message) {
  if (error instanceof z.ZodError) {
    return res.status(400).json({
      error: message,
      code: 'VALIDATION_ERROR',
      details: formatZodIssues(error),
    });
  }
  return null;
}

module.exports = { formatZodIssues, parseWithSchema, validationError };
