const express = require('express');
const { authenticate } = require('../middleware/auth');

function createLogRoutes(controller) {
  const router = express.Router();
  router.use(authenticate);
  router.post('/', controller.createLog);
  router.get('/', controller.getLogs);
  router.get('/summary', controller.getSummary);
  router.delete('/:id', controller.deleteLog);
  return router;
}

module.exports = { createLogRoutes };
