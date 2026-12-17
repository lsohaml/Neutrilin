const express = require('express');
const { authenticate } = require('../middleware/auth');

function createHealthRoutes({ geminiConfigured = false, usdaConfigured = false } = {}) {
  const router = express.Router();
  router.get('/', (req, res) => res.json({
    status: 'ok',
    features: { mealAnalysis: geminiConfigured, dailyInsights: geminiConfigured, foodDatabase: usdaConfigured },
  }));
  router.get('/me', authenticate, (req, res) => res.json({ user: req.user }));
  return router;
}

module.exports = { createHealthRoutes };
