require('dotenv').config({ quiet: true });
const bcrypt = require('bcryptjs');
const { prisma } = require('../src/lib/prisma');

const DEMO_EMAIL = 'demo@neutrilin.local';
const DEMO_PASSWORD = 'DemoPassword123';

/**
 * Ensures the local demo account exists so one-click demo sign-in works on fresh databases.
 */
async function ensureDemoUser(client = prisma) {
  const existing = await client.user.findUnique({ where: { email: DEMO_EMAIL } });
  if (existing) return existing;

  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 12);
  return client.user.create({
    data: {
      email: DEMO_EMAIL,
      passwordHash,
      profile: {
        create: {
          heightCm: 172,
          currentWeightKg: 72,
          activityLevel: 'moderately_active',
          age: 29,
          sexForCalculation: 'male',
        },
      },
      weightGoal: {
        create: {
          targetWeightKg: 68,
        },
      },
    },
  });
}

if (require.main === module) {
  ensureDemoUser()
    .then((user) => {
      console.log(`Demo user ready: ${user.email}`);
    })
    .catch((error) => {
      console.error('Seed failed:', error);
      process.exitCode = 1;
    })
    .finally(() => prisma.$disconnect());
}

module.exports = { ensureDemoUser, DEMO_EMAIL, DEMO_PASSWORD };
