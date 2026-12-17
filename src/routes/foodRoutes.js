const express = require('express');
const { authenticate } = require('../middleware/auth');
const { createRateLimiter } = require('../middleware/security');

function createFoodRoutes(controller) {
  const router = express.Router();
  router.use(authenticate);
  router.post('/analyze', createRateLimiter({
    windowMs: 60_000,
    max: 15,
    message: 'Meal analysis is busy. Please wait a moment and try again.',
  }), controller.analyze);
  router.post('/estimate', createRateLimiter({
    windowMs: 60_000,
    max: 30,
    message: 'Food lookup is busy. Please wait a moment and try again.',
  }), controller.estimate);
  return router;
}

module.exports = { createFoodRoutes };
