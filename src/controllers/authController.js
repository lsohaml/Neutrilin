const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { z } = require('zod');
const { getEnvConfig } = require('../config/env');
const { conflict, unauthorized } = require('../utils/errors');
const { parseWithSchema } = require('../utils/validation');

// Used when an email is not found so login latency matches a failed password check.
const DUMMY_PASSWORD_HASH = '$2b$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy';

const emailSchema = z
  .string({ error: 'Email is required.' })
  .trim()
  .min(1, 'Email is required.')
  .max(254, 'Email must be 254 characters or fewer.')
  .email('Enter a valid email address.')
  .transform((value) => value.toLowerCase());

const signupSchema = z.object({
  email: emailSchema,
  password: z
    .string({ error: 'Password is required.' })
    .min(8, 'Password must be at least 8 characters.')
    .max(128, 'Password must be 128 characters or fewer.'),
});

const loginSchema = z.object({
  email: emailSchema,
  password: z
    .string({ error: 'Password is required.' })
    .min(1, 'Password is required.')
    .max(128, 'Password must be 128 characters or fewer.'),
});

function publicUser(user) {
  return { id: user.id, email: user.email, createdAt: user.createdAt };
}

function issueToken(user) {
  const { jwtSecret, jwtExpiresIn } = getEnvConfig();
  return jwt.sign({ email: user.email }, jwtSecret, {
    subject: user.id,
    expiresIn: jwtExpiresIn,
  });
}

/**
 * Creates authentication route handlers backed by Prisma.
 */
function createAuthController(prisma) {
  return {
    async signup(req, res, next) {
      try {
        const { email, password } = parseWithSchema(
          signupSchema,
          req.body,
          'Enter a valid email and a password of at least 8 characters.',
        );

        const existing = await prisma.user.findUnique({ where: { email } });
        if (existing) {
          throw conflict('An account with that email already exists.');
        }

        const { bcryptRounds } = getEnvConfig();
        const passwordHash = await bcrypt.hash(password, bcryptRounds);
        const user = await prisma.user.create({
          data: { email, passwordHash },
        });

        return res.status(201).json({
          user: publicUser(user),
          token: issueToken(user),
        });
      } catch (error) {
        if (error?.code === 'P2002') {
          return next(conflict('An account with that email already exists.'));
        }
        return next(error);
      }
    },

    async login(req, res, next) {
      try {
        const { email, password } = parseWithSchema(
          loginSchema,
          req.body,
          'Enter a valid email and password.',
        );

        const user = await prisma.user.findUnique({ where: { email } });
        const hashToVerify = user ? user.passwordHash : DUMMY_PASSWORD_HASH;
        const passwordMatches = await bcrypt.compare(password, hashToVerify);

        if (!user || !passwordMatches) {
          throw unauthorized('Incorrect email or password.');
        }

        return res.json({
          user: publicUser(user),
          token: issueToken(user),
        });
      } catch (error) {
        return next(error);
      }
    },

    async me(req, res, next) {
      try {
        const user = prisma.user?.findUnique
          ? await prisma.user.findUnique({ where: { id: req.user.id } })
          : null;
        return res.json({
          user: user ? publicUser(user) : req.user,
        });
      } catch (error) {
        return next(error);
      }
    },
  };
}

module.exports = { createAuthController };
