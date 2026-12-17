const { z } = require('zod');
const { calculateBmi } = require('../utils/bmi');
const { conflict, notFoundError } = require('../utils/errors');
const { parseWithSchema } = require('../utils/validation');

const activityLevels = ['sedentary', 'lightly_active', 'moderately_active', 'very_active', 'extra_active'];

const profileSchema = z.object({
  heightCm: z.coerce.number().min(80, 'Height must be between 80 and 250 cm.').max(250, 'Height must be between 80 and 250 cm.'),
  currentWeightKg: z.coerce.number().min(25, 'Weight must be between 25 and 400 kg.').max(400, 'Weight must be between 25 and 400 kg.'),
  activityLevel: z.enum(activityLevels),
  age: z.coerce.number().int().min(18, 'Age must be between 18 and 120.').max(120, 'Age must be between 18 and 120.').optional(),
  sexForCalculation: z.enum(['female', 'male']).optional(),
});

const conditionSchema = z.object({
  name: z.string().trim().min(1, 'Condition name is required.').max(100),
  notes: z.string().trim().max(1000).optional(),
});

const medicalRecordSchema = z.object({
  medicalRecord: z.string().trim().max(10000),
});

const goalSchema = z
  .object({
    targetWeightKg: z.coerce.number().min(25).max(400).optional(),
    targetBmi: z.coerce.number().min(12).max(60).optional(),
    targetDate: z.coerce.date().optional(),
  })
  .refine((goal) => goal.targetWeightKg !== undefined || goal.targetBmi !== undefined, {
    message: 'Set a target weight or target BMI.',
  })
  .refine((goal) => !(goal.targetWeightKg !== undefined && goal.targetBmi !== undefined), {
    message: 'Choose either a target weight or target BMI, not both.',
  })
  .refine((goal) => !goal.targetDate || goal.targetDate >= new Date(new Date().toDateString()), {
    message: 'Target date must be today or later.',
  });

function formatProfile(profile) {
  return profile && { ...profile, bmi: calculateBmi(profile.currentWeightKg, profile.heightCm) };
}

/**
 * Creates profile, medical-condition, and weight-goal route handlers.
 */
function createProfileController(prisma) {
  return {
    async saveProfile(req, res, next) {
      try {
        const data = parseWithSchema(
          profileSchema,
          req.body,
          'Enter a height, weight, and activity level within the supported ranges.',
        );
        const profile = await prisma.profile.upsert({
          where: { userId: req.user.id },
          update: data,
          create: { userId: req.user.id, ...data },
        });
        return res.status(200).json({ profile: formatProfile(profile) });
      } catch (error) {
        return next(error);
      }
    },

    async getProfile(req, res, next) {
      try {
        const [profile, medicalConditions, goal] = await Promise.all([
          prisma.profile.findUnique({ where: { userId: req.user.id } }),
          prisma.medicalCondition.findMany({ where: { userId: req.user.id }, orderBy: { name: 'asc' } }),
          prisma.weightGoal.findUnique({ where: { userId: req.user.id } }),
        ]);
        return res.json({ profile: formatProfile(profile), medicalConditions, goal });
      } catch (error) {
        return next(error);
      }
    },

    async addMedicalCondition(req, res, next) {
      try {
        const data = parseWithSchema(
          conditionSchema,
          req.body,
          'Enter a medical-condition name and optional notes.',
        );
        const condition = await prisma.medicalCondition.create({
          data: { userId: req.user.id, ...data },
        });
        return res.status(201).json({ medicalCondition: condition });
      } catch (error) {
        return next(error);
      }
    },

    async saveMedicalRecord(req, res, next) {
      try {
        const { medicalRecord } = parseWithSchema(
          medicalRecordSchema,
          req.body,
          'Enter a medical record summary of 10,000 characters or fewer.',
        );
        const existingProfile = await prisma.profile.findUnique({ where: { userId: req.user.id } });
        if (!existingProfile) {
          throw conflict('Save your basic profile before adding a medical record.');
        }
        const profile = await prisma.profile.update({
          where: { userId: req.user.id },
          data: { medicalRecord },
        });
        return res.status(200).json({ medicalRecord: profile.medicalRecord });
      } catch (error) {
        return next(error);
      }
    },

    async deleteMedicalCondition(req, res, next) {
      try {
        const condition = await prisma.medicalCondition.findFirst({
          where: { id: req.params.id, userId: req.user.id },
        });
        if (!condition) {
          throw notFoundError('Medical condition not found.');
        }
        await prisma.medicalCondition.delete({ where: { id: condition.id } });
        return res.status(204).send();
      } catch (error) {
        return next(error);
      }
    },

    async saveGoal(req, res, next) {
      try {
        const parsed = parseWithSchema(
          goalSchema,
          req.body,
          'Set a realistic target weight or BMI and an optional future target date.',
        );
        const data = {
          targetWeightKg: parsed.targetWeightKg ?? null,
          targetBmi: parsed.targetBmi ?? null,
          targetDate: parsed.targetDate ?? null,
        };
        const goal = await prisma.weightGoal.upsert({
          where: { userId: req.user.id },
          update: data,
          create: { userId: req.user.id, ...data },
        });
        return res.status(200).json({ goal });
      } catch (error) {
        return next(error);
      }
    },

    async getGoal(req, res, next) {
      try {
        const goal = await prisma.weightGoal.findUnique({ where: { userId: req.user.id } });
        return res.json({ goal });
      } catch (error) {
        return next(error);
      }
    },
  };
}

module.exports = { activityLevels, createProfileController };
