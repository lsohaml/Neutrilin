const test = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const { createApp } = require('../src/app');

process.env.JWT_SECRET = 'test-secret-that-is-long-enough';

const createdAt = new Date('2026-09-01T00:00:00.000Z');
const users = new Map();
const profiles = new Map();
const conditions = new Map();
const goals = new Map();
const foodEntries = [];
const weightEntries = [];
let nextConditionId = 1;

const prisma = {
  user: {
    findUnique: async ({ where: { email, id } }) => {
      if (email) return users.get(email) || null;
      if (id) return [...users.values()].find((user) => user.id === id) || null;
      return null;
    },
    create: async ({ data }) => {
      const user = { id: `user-${users.size + 1}`, ...data, createdAt };
      users.set(user.email, user);
      return user;
    },
  },
  profile: {
    upsert: async ({ where: { userId }, update, create }) => {
      const record = profiles.get(userId) || { id: `profile-${userId}`, createdAt };
      const profile = { ...record, ...(profiles.has(userId) ? update : create), updatedAt: createdAt };
      profiles.set(userId, profile);
      return profile;
    },
    findUnique: async ({ where: { userId } }) => profiles.get(userId) || null,
    update: async ({ where: { userId }, data }) => {
      const profile = { ...profiles.get(userId), ...data, updatedAt: createdAt };
      profiles.set(userId, profile);
      return profile;
    },
  },
  medicalCondition: {
    create: async ({ data }) => {
      const condition = { id: `condition-${nextConditionId++}`, ...data };
      conditions.set(condition.id, condition);
      return condition;
    },
    findMany: async ({ where: { userId } }) => [...conditions.values()].filter((item) => item.userId === userId),
    findFirst: async ({ where: { id, userId } }) => {
      const condition = conditions.get(id);
      return condition?.userId === userId ? condition : null;
    },
    delete: async ({ where: { id } }) => conditions.delete(id),
  },
  weightGoal: {
    upsert: async ({ where: { userId }, update, create }) => {
      const goal = { id: `goal-${userId}`, ...(goals.get(userId) || create), ...(goals.has(userId) ? update : {}) };
      goals.set(userId, goal);
      return goal;
    },
    findUnique: async ({ where: { userId } }) => goals.get(userId) || null,
  },
  dailyLog: {
    findUnique: async () => null,
    upsert: async () => null,
  },
  foodEntry: {
    create: async ({ data }) => {
      const entry = { id: `entry-${foodEntries.length + 1}`, ...data, createdAt };
      foodEntries.push(entry);
      return entry;
    },
    findMany: async ({ where: { userId, loggedAt } }) =>
      foodEntries.filter(
        (entry) =>
          entry.userId === userId &&
          (!loggedAt || (entry.loggedAt >= loggedAt.gte && entry.loggedAt < loggedAt.lt)),
      ),
    findFirst: async ({ where: { id, userId } }) =>
      foodEntries.find((entry) => entry.id === id && entry.userId === userId) || null,
    delete: async ({ where: { id } }) => {
      const index = foodEntries.findIndex((entry) => entry.id === id);
      if (index === -1) return null;
      return foodEntries.splice(index, 1)[0];
    },
  },
  weightEntry: {
    upsert: async ({ where: { userId_recordedAt: { userId, recordedAt } }, update, create }) => {
      const existing = weightEntries.find(
        (entry) => entry.userId === userId && entry.recordedAt.getTime() === recordedAt.getTime(),
      );
      if (existing) {
        Object.assign(existing, update);
        return existing;
      }
      const entry = { id: `weight-${weightEntries.length + 1}`, ...create, createdAt };
      weightEntries.push(entry);
      return entry;
    },
    findMany: async ({ where: { userId } }) =>
      weightEntries.filter((entry) => entry.userId === userId).sort((a, b) => a.recordedAt - b.recordedAt),
    findFirst: async ({ where: { id, userId } }) =>
      weightEntries.find((entry) => entry.id === id && entry.userId === userId) || null,
    delete: async ({ where: { id } }) => {
      const index = weightEntries.findIndex((entry) => entry.id === id);
      if (index === -1) return null;
      return weightEntries.splice(index, 1)[0];
    },
  },
  suggestionCache: {
    findUnique: async () => null,
    upsert: async () => null,
  },
};

const app = createApp(prisma);

test('health endpoint reports OK', async () => {
  const response = await request(app).get('/health');
  assert.equal(response.status, 200);
  assert.equal(response.body.status, 'ok');
  assert.equal(response.body.features.mealAnalysis, false);
  assert.equal(response.body.features.dailyInsights, false);
  assert.equal(typeof response.body.features.foodDatabase, 'boolean');
  assert.ok(response.headers['x-request-id']);
});

test('users can sign up, log in, check session, and reject invalid credentials', async () => {
  const invalidSignup = await request(app)
    .post('/auth/signup')
    .send({ email: 'not-an-email', password: 'short' });
  assert.equal(invalidSignup.status, 400);
  assert.equal(invalidSignup.body.code, 'VALIDATION_ERROR');
  assert.ok(invalidSignup.body.details.fieldErrors.email);
  assert.ok(invalidSignup.body.details.fieldErrors.password);

  const signup = await request(app)
    .post('/auth/signup')
    .send({ email: '  Test@Example.com ', password: 'safe-password' });
  assert.equal(signup.status, 201);
  assert.equal(signup.body.user.email, 'test@example.com');
  assert.ok(signup.body.token);

  const duplicate = await request(app)
    .post('/auth/signup')
    .send({ email: 'test@example.com', password: 'safe-password' });
  assert.equal(duplicate.status, 409);

  const wrongPassword = await request(app)
    .post('/auth/login')
    .send({ email: 'test@example.com', password: 'bad' });
  assert.equal(wrongPassword.status, 401);
  assert.equal(wrongPassword.body.error, 'Incorrect email or password.');

  const unknownUser = await request(app)
    .post('/auth/login')
    .send({ email: 'nobody@example.com', password: 'safe-password' });
  assert.equal(unknownUser.status, 401);

  const login = await request(app)
    .post('/auth/login')
    .send({ email: 'TEST@EXAMPLE.COM', password: 'safe-password' });
  assert.equal(login.status, 200);
  assert.ok(login.body.token);

  const profile = await request(app)
    .get('/health/me')
    .set('Authorization', `Bearer ${login.body.token}`);
  assert.equal(profile.status, 200);
  assert.equal(profile.body.user.email, 'test@example.com');

  const authMe = await request(app)
    .get('/auth/me')
    .set('Authorization', `Bearer ${login.body.token}`);
  assert.equal(authMe.status, 200);
  assert.equal(authMe.body.user.email, 'test@example.com');
});

test('authenticated users can complete and retrieve their profile', async () => {
  const signup = await request(app)
    .post('/auth/signup')
    .send({ email: 'profile@example.com', password: 'safe-password' });
  const auth = { Authorization: `Bearer ${signup.body.token}` };

  const saveProfile = await request(app).post('/profile').set(auth).send({
    heightCm: 170,
    currentWeightKg: 70,
    activityLevel: 'moderately_active',
    age: 30,
    sexForCalculation: 'female',
  });
  assert.equal(saveProfile.status, 200);
  assert.equal(saveProfile.body.profile.bmi, 24.2);

  const record = await request(app).post('/profile/medical-record').set(auth).send({
    medicalRecord: 'User-entered summary: iron deficiency was previously noted in a health record.',
  });
  assert.equal(record.status, 200);
  assert.match(record.body.medicalRecord, /User-entered summary/);

  const clearedRecord = await request(app).post('/profile/medical-record').set(auth).send({ medicalRecord: '' });
  assert.equal(clearedRecord.status, 200);
  assert.equal(clearedRecord.body.medicalRecord, '');

  const condition = await request(app)
    .post('/profile/medical-conditions')
    .set(auth)
    .send({ name: 'Iron deficiency anemia', notes: 'Self-reported' });
  assert.equal(condition.status, 201);

  const goal = await request(app)
    .post('/profile/goal')
    .set(auth)
    .send({ targetWeightKg: 65, targetDate: '2026-12-31' });
  assert.equal(goal.status, 200);
  assert.equal(goal.body.goal.targetWeightKg, 65);

  const conflictingGoal = await request(app)
    .post('/profile/goal')
    .set(auth)
    .send({ targetWeightKg: 65, targetBmi: 22 });
  assert.equal(conflictingGoal.status, 400);

  const calorieTarget = await request(app).get('/calorie-target').set(auth);
  assert.equal(calorieTarget.status, 200);
  assert.equal(calorieTarget.body.direction, 'lose');
  assert.equal(calorieTarget.body.calorieTarget, 1751);

  const nutrientFlags = await request(app).get('/nutrient-flags').set(auth);
  assert.equal(nutrientFlags.status, 200);
  assert.equal(nutrientFlags.body.flags[0].considerations[0].nutrient, 'Iron');

  const food = await request(app)
    .post('/logs')
    .set(auth)
    .send({ name: 'Oatmeal', calories: 320, loggedAt: '2026-08-31T20:00:00.000Z', timeZone: 'Asia/Kolkata' });
  assert.equal(food.status, 201);
  assert.equal(food.body.caloriesConsumed, 320);

  const summary = await request(app).get('/logs/summary?date=2026-09-01&timeZone=Asia%2FKolkata').set(auth);
  assert.equal(summary.status, 200);
  assert.equal(summary.body.remainingCalories, 1431);

  const deleteFood = await request(app).delete(`/logs/${food.body.entry.id}?timeZone=Asia%2FKolkata`).set(auth);
  assert.equal(deleteFood.status, 200);
  assert.equal(deleteFood.body.caloriesConsumed, 0);

  const mealAnalysis = {
    is_food: true,
    needs_clarification: false,
    clarifying_questions: [],
    sources: [],
    meal_type: 'lunch',
    items: [{ name: 'Lentil soup', quantity: '1 bowl', calories: 230, protein_g: 14, carbs_g: 38, fat_g: 3, fiber_g: 12, sugar_g: 4 }],
    totals: { calories: 230, protein_g: 14, carbs_g: 38, fat_g: 3, fiber_g: 12, sugar_g: 4 },
    health_score: 8,
    coach_feedback: 'A filling lunch estimate.',
  };
  const savedAnalysis = await request(app).post('/logs').set(auth).send({ nutritionAnalysis: mealAnalysis });
  assert.equal(savedAnalysis.status, 201);
  assert.equal(savedAnalysis.body.entry.calories, 230);
  assert.equal(savedAnalysis.body.entry.proteinG, 14);
  assert.deepEqual(savedAnalysis.body.entry.nutritionAnalysis, mealAnalysis);
  await request(app).delete(`/logs/${savedAnalysis.body.entry.id}`).set(auth);

  const unansweredMeal = await request(app).post('/logs').set(auth).send({ nutritionAnalysis: {
    ...mealAnalysis,
    needs_clarification: true,
    clarifying_questions: ['How many pieces?'],
    items: [],
    totals: { calories: 0, protein_g: 0, carbs_g: 0, fat_g: 0, fiber_g: 0, sugar_g: 0 },
  } });
  assert.equal(unansweredMeal.status, 422);

  const firstOfflineTurn = await request(app)
    .post('/foods/analyze')
    .set(auth)
    .send({ description: 'panipuri' });
  assert.equal(firstOfflineTurn.status, 200);
  assert.equal(firstOfflineTurn.body.needs_clarification, true);
  const textOnlyApple = await request(app)
    .post('/foods/analyze')
    .set(auth)
    .send({ description: 'apple' });
  assert.equal(textOnlyApple.status, 200);
  assert.equal(textOnlyApple.body.is_food, true);
  assert.equal(textOnlyApple.body.totals.calories, 95);
  const textOnlyAppleFromForm = await request(app)
    .post('/foods/analyze')
    .set(auth)
    .send({ description: 'apple', quantity: '', image: null, clarifications: [] });
  assert.equal(textOnlyAppleFromForm.status, 200);
  assert.equal(textOnlyAppleFromForm.body.is_food, true);
  assert.equal(textOnlyAppleFromForm.body.totals.calories, 95);
  const offlineEstimate = await request(app)
    .post('/foods/analyze')
    .set(auth)
    .send({ description: 'panipuri', clarifications: [{ questions: firstOfflineTurn.body.clarifying_questions, answer: '6 puris with potato filling' }] });
  assert.equal(offlineEstimate.status, 200);
  assert.equal(offlineEstimate.body.totals.calories, 225);
  const unsupportedOfflineFood = await request(app)
    .post('/foods/analyze')
    .set(auth)
    .send({ description: 'a bowl of kimchi jjigae' });
  assert.equal(unsupportedOfflineFood.status, 200);
  assert.equal(unsupportedOfflineFood.body.is_food, false);

  const firstWeight = await request(app)
    .post('/progress/weight')
    .set(auth)
    .send({ weightKg: 70, recordedAt: '2026-08-01T00:00:00.000Z' });
  assert.equal(firstWeight.status, 201);

  const secondWeight = await request(app)
    .post('/progress/weight')
    .set(auth)
    .send({ weightKg: 69, recordedAt: '2026-09-01T00:00:00.000Z' });
  assert.equal(secondWeight.status, 201);

  const progress = await request(app).get('/progress').set(auth);
  assert.equal(progress.status, 200);
  assert.equal(progress.body.progress.percent, 20);
  assert.equal(progress.body.progress.estimatedWeeksRemaining, 8);

  const deleteSecondWeight = await request(app)
    .delete(`/progress/weight/${secondWeight.body.entry.id}`)
    .set(auth);
  assert.equal(deleteSecondWeight.status, 204);

  const suggestions = await request(app).get('/suggestions').set(auth);
  assert.equal(suggestions.status, 503);

  const loaded = await request(app).get('/profile').set(auth);
  assert.equal(loaded.status, 200);
  assert.equal(loaded.body.medicalConditions.length, 1);
  assert.equal(loaded.body.goal.targetWeightKg, 65);

  const remove = await request(app)
    .delete(`/profile/medical-conditions/${condition.body.medicalCondition.id}`)
    .set(auth);
  assert.equal(remove.status, 204);
});
