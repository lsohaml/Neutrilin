const { calculateCalorieTarget } = require('../utils/calorieEngine');
const { getNutrientFlags } = require('../data/nutrientRules');
const { dayBoundsForInstant, isValidTimeZone } = require('../utils/dates');
const { badRequest, serviceUnavailable, tooManyRequests, unprocessable } = require('../utils/errors');

function parseSuggestions(text) {
  const cleaned = text.replace(/^```json\s*/i, '').replace(/```\s*$/, '').trim();
  const parsed = JSON.parse(cleaned);
  if (
    !Array.isArray(parsed.suggestions) ||
    !parsed.suggestions.every((item) => typeof item.suggestion === 'string' && typeof item.why === 'string')
  ) {
    throw new Error('The AI response did not use the requested format.');
  }
  return parsed.suggestions.slice(0, 4);
}

function buildPrompt({ profile, target, flags, foodEntries = [] }) {
  const caloriesConsumed = foodEntries.reduce((sum, entry) => sum + (Number(entry.calories) || 0), 0);
  const macroFields = ['proteinG', 'carbsG', 'fatG', 'fiberG', 'sugarG'];
  const macroTotals = Object.fromEntries(macroFields.map((field) => [
    field,
    foodEntries.reduce((sum, entry) => sum + (Number(entry[field]) || 0), 0),
  ]));
  const hasMacroData = foodEntries.some((entry) => macroFields.some((field) => entry[field] != null));
  return `Create 2-4 brief, practical, general-wellness nutrition suggestions from this user data. Return only JSON: {"suggestions":[{"suggestion":"...","why":"..."}]}.

Rules: Ground every suggestion in the data below. Do not diagnose, claim a deficiency, prescribe treatment or supplements, recommend an extreme calorie restriction, or override a clinician. Do not invent foods already eaten. If intake is absent, say that no meals have been logged. Treat macro figures as estimates and say so when referencing them. Do not moralize food or encourage skipping meals. Mention a clinician/registered dietitian when condition-related information needs individual assessment.

User data:
- Daily calorie target: ${target.calorieTarget} kcal (${target.direction} goal)
- Today logged calories: ${caloriesConsumed} kcal${foodEntries.length ? '' : ' (no meals have been logged)'}
- Remaining estimate: ${Math.max(target.calorieTarget - caloriesConsumed, 0)} kcal
- Today's logged foods: ${JSON.stringify(foodEntries.map((entry) => ({ name: entry.name, calories: entry.calories })))}
- Estimated macro totals from AI-analyzed meals: ${hasMacroData ? JSON.stringify({ protein_g: macroTotals.proteinG, carbs_g: macroTotals.carbsG, fat_g: macroTotals.fatG, fiber_g: macroTotals.fiberG, sugar_g: macroTotals.sugarG }) : 'No AI macro estimates logged yet.'}
- Nutrition considerations from user-entered conditions: ${JSON.stringify(flags)}
- Activity level: ${profile.activityLevel}`;
}

function createSuggestionService({ prisma, ai, now = () => new Date() }) {
  const recentRequests = new Map();

  return {
    async getTodaySuggestions(userId, timeZone = 'UTC') {
      const currentTime = now();
      if (!isValidTimeZone(timeZone)) throw badRequest('Use a valid time zone, such as Asia/Kolkata.');
      const today = dayBoundsForInstant(currentTime, timeZone);

      const [profile, goal, conditions, foodEntries] = await Promise.all([
        prisma.profile.findUnique({ where: { userId } }),
        prisma.weightGoal.findUnique({ where: { userId } }),
        prisma.medicalCondition.findMany({ where: { userId }, orderBy: { name: 'asc' } }),
        prisma.foodEntry.findMany({ where: { userId, loggedAt: { gte: today.start, lt: today.end } }, orderBy: { loggedAt: 'asc' } }),
      ]);

      if (!profile?.age || !profile?.sexForCalculation) {
        throw unprocessable('Complete your profile with age and sex for calculation before requesting suggestions.');
      }

      const cached = await prisma.suggestionCache.findUnique({
        where: { userId_date: { userId, date: today.start } },
      });
      if (cached?.expiresAt > currentTime) {
        try {
          return { suggestions: JSON.parse(cached.suggestionsJson), cached: true };
        } catch {
          // Corrupt cache entry falls through to regenerate cleanly.
        }
      }

      const previousRequest = recentRequests.get(userId);
      if (previousRequest && currentTime.getTime() - previousRequest < 60_000) {
        throw tooManyRequests('Please wait a minute before requesting another fresh suggestion.');
      }
      if (!ai) {
        throw serviceUnavailable('AI suggestions are not configured yet. Add GEMINI_API_KEY to the server environment.');
      }

      recentRequests.set(userId, currentTime.getTime());
      const target = calculateCalorieTarget(profile, goal);
      const responseText = await ai.generate(
        buildPrompt({ profile, target, flags: getNutrientFlags(conditions), foodEntries }),
      );
      const suggestions = parseSuggestions(responseText);
      const expiresAt = new Date(currentTime.getTime() + 6 * 60 * 60 * 1000);

      await prisma.suggestionCache.upsert({
        where: { userId_date: { userId, date: today.start } },
        update: { suggestionsJson: JSON.stringify(suggestions), expiresAt },
        create: { userId, date: today.start, suggestionsJson: JSON.stringify(suggestions), expiresAt },
      });

      return { suggestions, cached: false };
    },
  };
}

module.exports = { createSuggestionService, buildPrompt, parseSuggestions };
