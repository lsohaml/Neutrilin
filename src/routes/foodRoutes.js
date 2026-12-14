const express = require('express');
const { authenticate } = require('../middleware/auth');

function createFoodRoutes(controller) {
  const router = express.Router();
  router.use(authenticate);
  router.post('/estimate', controller.estimate);
  return router;
}

module.exports = { createFoodRoutes };
