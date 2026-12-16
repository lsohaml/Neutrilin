require('dotenv').config({ quiet: true });
const bcrypt = require('bcryptjs');
const { prisma } = require('../src/lib/prisma');

const DEMO_EMAIL = 'demo@neutrilin.local';
const DEMO_PASSWORD = 'DemoPassword123';

/**
 * Ensures the local demo account exists so one-click demo sign-in works on fresh databases.
 */
async function ensureDemoUser(client = prisma) {
  let existing = await client.user.findUnique({
    where: { email: DEMO_EMAIL },
    include: { profile: true, weightGoal: true },
  });

  if (!existing) {
    const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 12);
    existing = await client.user.create({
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
        weightGoal: { create: { targetWeightKg: 68 } },
      },
      include: { profile: true, weightGoal: true },
    });
  }

  const repairs = {};
  if (!existing.profile) {
    repairs.profile = {
      create: {
        heightCm: 172,
        currentWeightKg: 72,
        activityLevel: 'moderately_active',
        age: 29,
        sexForCalculation: 'male',
      },
    };
  } else {
    const profileRepairs = {};
    if (!existing.profile.age) profileRepairs.age = 29;
    if (!existing.profile.sexForCalculation) profileRepairs.sexForCalculation = 'male';
    if (Object.keys(profileRepairs).length) repairs.profile = { update: profileRepairs };
  }
  if (!existing.weightGoal) repairs.weightGoal = { create: { targetWeightKg: 68 } };
  if (Object.keys(repairs).length) {
    existing = await client.user.update({
      where: { id: existing.id },
      data: repairs,
      include: { profile: true, weightGoal: true },
    });
  }
  return existing;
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
