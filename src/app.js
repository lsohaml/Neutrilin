const express = require('express');
const cors = require('cors');
const { createAuthController } = require('./controllers/authController');
const { createAuthRoutes } = require('./routes/authRoutes');
const { createHealthRoutes } = require('./routes/healthRoutes');
const { createProfileController } = require('./controllers/profileController');
const { createProfileRoutes } = require('./routes/profileRoutes');
const { createCalorieController } = require('./controllers/calorieController');
const { createCalorieRoutes } = require('./routes/calorieRoutes');
const { createNutrientController } = require('./controllers/nutrientController');
const { createNutrientRoutes } = require('./routes/nutrientRoutes');
const { createSuggestionService } = require('./services/suggestionService');
const { createSuggestionController } = require('./controllers/suggestionController');
const { createSuggestionRoutes } = require('./routes/suggestionRoutes');
const { createLogController } = require('./controllers/logController');
const { createLogRoutes } = require('./routes/logRoutes');
const { createFoodController } = require('./controllers/foodController');
const { createFoodRoutes } = require('./routes/foodRoutes');
const { createFoodEstimateService } = require('./services/foodEstimateService');
const { createMealAgentService } = require('./services/mealAgentService');
const { createProgressController } = require('./controllers/progressController');
const { createProgressRoutes } = require('./routes/progressRoutes');
const { requestContext } = require('./middleware/requestContext');
const { securityHeaders, createRateLimiter } = require('./middleware/security');
const { notFound, errorHandler } = require('./middleware/errorHandler');

function isLocalDevOrigin(origin) {
  return /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(origin);
}

function createCorsOptions() {
  const configured = (process.env.CORS_ORIGIN || '')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
  const isProd = process.env.NODE_ENV === 'production';

  return {
    origin(origin, callback) {
      if (!origin) return callback(null, true);
      if (configured.includes(origin)) return callback(null, true);
      if (!isProd && isLocalDevOrigin(origin)) return callback(null, true);
      return callback(null, false);
    },
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Request-Id'],
  };
}

/**
 * Builds and configures the Neutrilin Express application.
 */
function createApp(prisma, ai = null) {
  const app = express();
  const foodEstimateService = createFoodEstimateService();
  app.disable('x-powered-by');

  app.use(requestContext);
  app.use(securityHeaders);
  app.use(cors(createCorsOptions()));
  app.use(express.json({ limit: '6mb' }));

  const authRateLimiter = createRateLimiter({ windowMs: 60_000, max: 60 });

  app.use('/auth', authRateLimiter, createAuthRoutes(createAuthController(prisma)));
  app.use('/health', createHealthRoutes({
    geminiConfigured: Boolean(ai),
    usdaConfigured: Boolean(process.env.USDA_API_KEY || process.env.NODE_ENV === 'development'),
  }));
  app.use('/profile', createProfileRoutes(createProfileController(prisma)));
  app.use('/calorie-target', createCalorieRoutes(createCalorieController(prisma)));
  app.use('/nutrient-flags', createNutrientRoutes(createNutrientController(prisma)));
  app.use('/suggestions', createSuggestionRoutes(createSuggestionController(createSuggestionService({ prisma, ai }))));
  app.use('/logs', createLogRoutes(createLogController(prisma)));
  app.use('/foods', createFoodRoutes(createFoodController({
    foodEstimateService,
    mealAgentService: createMealAgentService({ ai, foodEstimateService }),
  })));
  app.use('/progress', createProgressRoutes(createProgressController(prisma)));

  app.use(notFound);
  app.use(errorHandler);
  return app;
}

module.exports = { createApp };
