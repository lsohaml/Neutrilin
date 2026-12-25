const dotenv = require('dotenv');

dotenv.config({ quiet: true });

const required = ['DATABASE_URL', 'JWT_SECRET'];

/**
 * Validates that all required server environment variables are present.
 * Throws a descriptive error if any required variable is missing.
 */
function validateEnvironment() {
  const missing = required.filter((key) => !process.env[key]);
  if (missing.length) {
    throw new Error(`Missing required environment variables: ${missing.join(', ')}`);
  }
}

/**
 * Returns centralized, normalized runtime configuration from environment variables.
 */
function getEnvConfig() {
  const nodeEnv = process.env.NODE_ENV || 'development';
  const jwtSecret = process.env.JWT_SECRET;
  if (!jwtSecret) {
    throw new Error('JWT_SECRET environment variable is required.');
  }

  const corsOrigins = (process.env.CORS_ORIGIN || '')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

  return {
    nodeEnv,
    port: Number(process.env.PORT || 4000),
    jwtSecret,
    jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
    bcryptRounds: Number(process.env.BCRYPT_ROUNDS || 12),
    corsOrigins,
    geminiApiKey: process.env.GEMINI_API_KEY || '',
    geminiModel: process.env.GEMINI_MODEL || 'gemini-2.5-flash',
    usdaApiKey: process.env.USDA_API_KEY || (nodeEnv === 'development' ? 'DEMO_KEY' : ''),
  };
}

module.exports = { validateEnvironment, getEnvConfig };
