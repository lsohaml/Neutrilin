const { z } = require('zod');
const { parseWithSchema } = require('../utils/validation');
const { SUPPORTED_IMAGE_TYPES } = require('../services/mealAgentService');

const estimateSchema = z.object({
  food: z.string().trim().min(1, 'Enter a food name.').max(140),
  quantity: z.string().trim().min(1, 'Enter a quantity.').max(80),
});

const analyzeSchema = z.object({
  description: z.string().trim().max(1000).optional().default(''),
  quantity: z.string().trim().max(100).optional().default(''),
  image: z.object({
    mimeType: z.string().refine((type) => SUPPORTED_IMAGE_TYPES.has(type), 'Use a JPEG, PNG, or WebP food photo.'),
    data: z.string().min(1, 'Choose a readable food image.').max(5_600_000),
  }).nullable().optional(),
  clarifications: z.array(z.object({
    questions: z.array(z.string().trim().min(1).max(180)).min(1).max(2),
    answer: z.string().trim().min(1).max(500),
  })).max(2).optional().default([]),
}).refine((data) => data.description.length > 0 || Boolean(data.image), {
  message: 'Describe the meal or add a food photo.',
});

function createFoodController({ foodEstimateService, mealAgentService }) {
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
    async analyze(req, res, next) {
      try {
        const data = parseWithSchema(analyzeSchema, req.body, 'Describe the meal or add a food photo.');
        return res.json(await mealAgentService.analyze(data));
      } catch (error) {
        return next(error);
      }
    },
  };
}

module.exports = { createFoodController };
