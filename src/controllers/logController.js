const { z } = require('zod');
const { calculateCalorieTarget } = require('../utils/calorieEngine');
const { toDayStart, nextDay } = require('../utils/dates');
const { badRequest, notFoundError, unprocessable } = require('../utils/errors');
const { parseWithSchema } = require('../utils/validation');

const foodEntrySchema = z.object({
  name: z.string().trim().min(1, 'Food name is required.').max(140),
  calories: z.coerce.number().int('Calories must be a whole number.').min(0).max(10000),
  loggedAt: z.coerce.date().optional(),
});

/**
 * Runs a callback inside a Prisma transaction when supported, or directly against the client mock.
 */
async function withTransaction(prisma, fn) {
  if (typeof prisma.$transaction === 'function') {
    return prisma.$transaction(fn);
  }
  return fn(prisma);
}

/**
 * Recomputes and persists the DailyLog calorie total for a given user and UTC day start.
 */
async function syncDailyCalories(tx, userId, dayStart) {
  const entries = await tx.foodEntry.findMany({
    where: { userId, loggedAt: { gte: dayStart, lt: nextDay(dayStart) } },
  });
  const caloriesConsumed = entries.reduce((total, item) => total + item.calories, 0);

  await tx.dailyLog.upsert({
    where: { userId_date: { userId, date: dayStart } },
    update: { caloriesConsumed },
    create: { userId, date: dayStart, caloriesConsumed },
  });

  return caloriesConsumed;
}

/**
 * Creates food-log and daily-calorie-summary route handlers.
 */
function createLogController(prisma) {
  async function listForDate(userId, date) {
    const start = toDayStart(date);
    if (!start) {
      throw badRequest('Use a valid date in YYYY-MM-DD format.');
    }
    const entries = await prisma.foodEntry.findMany({
      where: { userId, loggedAt: { gte: start, lt: nextDay(start) } },
      orderBy: { loggedAt: 'desc' },
    });
    const caloriesConsumed = entries.reduce((total, entry) => total + entry.calories, 0);
    return { date: start.toISOString().slice(0, 10), entries, caloriesConsumed };
  }

  return {
    async createLog(req, res, next) {
      try {
        const data = parseWithSchema(
          foodEntrySchema,
          req.body,
          'Enter a food name, calories between 0 and 10,000, and an optional valid date/time.',
        );
        const loggedAt = data.loggedAt || new Date();
        const day = toDayStart(loggedAt);

        const result = await withTransaction(prisma, async (tx) => {
          const entry = await tx.foodEntry.create({
            data: { userId: req.user.id, name: data.name, calories: data.calories, loggedAt },
          });
          const caloriesConsumed = await syncDailyCalories(tx, req.user.id, day);
          return { entry, caloriesConsumed };
        });

        return res.status(201).json(result);
      } catch (error) {
        return next(error);
      }
    },

    async deleteLog(req, res, next) {
      try {
        const deleted = await withTransaction(prisma, async (tx) => {
          const entry = await tx.foodEntry.findFirst({
            where: { id: req.params.id, userId: req.user.id },
          });
          if (!entry) {
            throw notFoundError('Food entry not found.');
          }
          await tx.foodEntry.delete({ where: { id: entry.id } });
          const day = toDayStart(entry.loggedAt);
          const caloriesConsumed = await syncDailyCalories(tx, req.user.id, day);
          return { deletedId: entry.id, caloriesConsumed };
        });

        return res.json(deleted);
      } catch (error) {
        return next(error);
      }
    },

    async getLogs(req, res, next) {
      try {
        const result = await listForDate(req.user.id, req.query.date);
        return res.json(result);
      } catch (error) {
        return next(error);
      }
    },

    async getSummary(req, res, next) {
      try {
        const result = await listForDate(req.user.id, req.query.date);
        const [profile, goal] = await Promise.all([
          prisma.profile.findUnique({ where: { userId: req.user.id } }),
          prisma.weightGoal.findUnique({ where: { userId: req.user.id } }),
        ]);
        if (!profile?.age || !profile?.sexForCalculation) {
          throw unprocessable('Complete your profile with age and sex for calculation before requesting a summary.');
        }
        const target = calculateCalorieTarget(profile, goal);
        return res.json({
          ...result,
          calorieTarget: target.calorieTarget,
          remainingCalories: Math.max(target.calorieTarget - result.caloriesConsumed, 0),
          overTargetCalories: Math.max(result.caloriesConsumed - target.calorieTarget, 0),
        });
      } catch (error) {
        return next(error);
      }
    },
  };
}

module.exports = { createLogController };
