const { z } = require('zod');
const { parseWithSchema } = require('../utils/validation');

const estimateSchema = z.object({
  food: z.string().trim().min(1, 'Enter a food name.').max(140),
  quantity: z.string().trim().min(1, 'Enter a quantity.').max(80),
});

function createFoodController(foodEstimateService) {
  return {
    async estimate(req, res, next) {
      try {
        const data = parseWithSchema(
          estimateSchema,
          req.body,
          'Enter a food and a quantity to estimate calories.',
        );
        return res.json(await foodEstimateService.estimate(data));
      } catch (error) {
        return next(error);
      }
    },
  };
}

module.exports = { createFoodController };
