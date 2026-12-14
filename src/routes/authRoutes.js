const express = require('express');
const { authenticate } = require('../middleware/auth');

function createAuthRoutes(controller) {
  const router = express.Router();
  router.post('/signup', controller.signup);
  router.post('/login', controller.login);
  router.get('/me', authenticate, controller.me);
  return router;
}

module.exports = { createAuthRoutes };
