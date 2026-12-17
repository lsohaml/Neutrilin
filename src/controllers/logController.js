const { z } = require('zod');
const { calculateCalorieTarget } = require('../utils/calorieEngine');
const { dayBoundsForDate, dayBoundsForInstant, isValidTimeZone } = require('../utils/dates');
const { badRequest, notFoundError, unprocessable } = require('../utils/errors');
const { parseWithSchema } = require('../utils/validation');
const { mealAnalysisSchema } = require('../services/mealAgentService');

const foodEntrySchema = z.object({
  name: z.string().trim().min(1, 'Food name is required.').max(140).optional(),
  calories: z.coerce.number().int('Calories must be a whole number.').min(0).max(10000).optional(),
  nutritionAnalysis: mealAnalysisSchema.optional(),
  loggedAt: z.coerce.date().optional(),
  timeZone: z.string().max(100).optional().default('UTC').refine(isValidTimeZone, 'Use a valid time zone.'),
}).refine((data) => Boolean(data.nutritionAnalysis || data.name) && (data.calories !== undefined || data.nutritionAnalysis), {
  message: 'Provide a food name and calories or a complete meal analysis.',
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
 * Recomputes and persists the DailyLog calorie total for a user's local calendar day.
 */
async function syncDailyCalories(tx, userId, day) {
  const entries = await tx.foodEntry.findMany({
    where: { userId, loggedAt: { gte: day.start, lt: day.end } },
  });
  const caloriesConsumed = entries.reduce((total, item) => total + item.calories, 0);

  await tx.dailyLog.upsert({
    where: { userId_date: { userId, date: day.start } },
    update: { caloriesConsumed },
    create: { userId, date: day.start, caloriesConsumed },
  });

  return caloriesConsumed;
}

/**
 * Creates food-log and daily-calorie-summary route handlers.
 */
function createLogController(prisma) {
  async function listForDate(userId, date, timeZone = 'UTC') {
    const day = dayBoundsForDate(date, timeZone);
    const entries = await prisma.foodEntry.findMany({
      where: { userId, loggedAt: { gte: day.start, lt: day.end } },
      orderBy: { loggedAt: 'desc' },
    });
    const caloriesConsumed = entries.reduce((total, entry) => total + entry.calories, 0);
    return { date: day.date, entries, caloriesConsumed };
  }

  return {
    async createLog(req, res, next) {
      try {
        const data = parseWithSchema(
          foodEntrySchema,
          req.body,
          'Enter a food name, calories between 0 and 10,000, and an optional valid date/time.',
        );
        const analysis = data.nutritionAnalysis;
        if (analysis && !analysis.is_food) {
          throw unprocessable('Only a meal analysis that identifies food can be added to the log.');
        }
        if (analysis?.needs_clarification) {
          throw unprocessable('Answer the meal questions before saving an estimate.');
        }
        const analyzedName = analysis
          ? `${analysis.meal_type}: ${analysis.items.map((item) => `${item.quantity} ${item.name}`).join(', ')}`.slice(0, 140)
          : data.name;
        const calories = analysis?.totals.calories ?? data.calories;
        const loggedAt = data.loggedAt || new Date();
        const day = dayBoundsForInstant(loggedAt, data.timeZone);

        const result = await withTransaction(prisma, async (tx) => {
          const entry = await tx.foodEntry.create({
            data: {
              userId: req.user.id,
              name: analyzedName,
              calories,
              mealType: analysis?.meal_type,
              proteinG: analysis?.totals.protein_g,
              carbsG: analysis?.totals.carbs_g,
              fatG: analysis?.totals.fat_g,
              fiberG: analysis?.totals.fiber_g,
              sugarG: analysis?.totals.sugar_g,
              nutritionAnalysis: analysis,
              loggedAt,
            },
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
          const timeZone = req.query.timeZone || 'UTC';
          if (!isValidTimeZone(timeZone)) throw badRequest('Use a valid time zone, such as Asia/Kolkata.');
          const day = dayBoundsForInstant(entry.loggedAt, timeZone);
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
        const result = await listForDate(req.user.id, req.query.date, req.query.timeZone || 'UTC');
        return res.json(result);
      } catch (error) {
        return next(error);
      }
    },

    async getSummary(req, res, next) {
      try {
        const result = await listForDate(req.user.id, req.query.date, req.query.timeZone || 'UTC');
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
