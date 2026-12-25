const test = require('node:test');
const assert = require('node:assert/strict');
const { createMealAgentService, SYSTEM_INSTRUCTION, RESPONSE_SCHEMA, validateImage, offlineFoodEstimate, referenceLookupInput } = require('../src/services/mealAgentService');

function mealResponse(overrides = {}) {
  return {
    is_food: true,
    meal_type: 'lunch',
    items: [
      { name: 'Lentil soup', quantity: '1 medium bowl', calories: 230, protein_g: 14.2, carbs_g: 38, fat_g: 3.1, fiber_g: 12, sugar_g: 4 },
      { name: 'Sourdough toast', quantity: '2 slices', calories: 180, protein_g: 6, carbs_g: 34, fat_g: 2, fiber_g: 2, sugar_g: 2 },
    ],
    totals: { calories: 999, protein_g: 0, carbs_g: 0, fat_g: 0, fiber_g: 0, sugar_g: 0 },
    health_score: 8,
    coach_feedback: 'This meal includes fiber and protein. Add water if you like. A third sentence should be removed.',
    ...overrides,
  };
}

test('meal agent requests the strict response schema and recalculates totals from items', async () => {
  let request;
  const service = createMealAgentService({
    ai: { generateStructured: async (options) => { request = options; return { text: JSON.stringify(mealResponse()) }; } },
  });

  const result = await service.analyze({ description: 'lentil soup and sourdough', quantity: '' });
  assert.equal(request.config.systemInstruction, SYSTEM_INSTRUCTION);
  assert.equal(request.config.responseSchema, RESPONSE_SCHEMA);
  assert.match(request.contents[0].parts[0].text, /choose a realistic standard serving/i);
  assert.equal(result.totals.calories, 410);
  assert.equal(result.totals.protein_g, 20.2);
  assert.equal(result.coach_feedback, 'This meal includes fiber and protein. Add water if you like.');
});

test('meal agent passes an optional validated image as inlineData', async () => {
  let request;
  const service = createMealAgentService({
    ai: { generateStructured: async (options) => { request = options; return { text: JSON.stringify(mealResponse()) }; } },
  });
  const pngHeader = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).toString('base64');

  await service.analyze({ description: '', image: { mimeType: 'image/png', data: pngHeader } });
  assert.deepEqual(request.contents[0].parts[1].inlineData, { mimeType: 'image/png', data: pngHeader });
});

test('pani puri without a piece count asks a follow-up before estimating', async () => {
  const service = createMealAgentService({ ai: null });
  const result = await service.analyze({ description: 'panipuri' });
  assert.equal(result.needs_clarification, true);
  assert.match(result.clarifying_questions[0], /how many puris/i);
  assert.deepEqual(result.items, []);
  assert.equal(result.totals.calories, 0);
});

test('offline pani puri estimate uses the answered piece count and source reference', async () => {
  const service = createMealAgentService({ ai: null });
  const prompt = await service.analyze({ description: 'panipuri' });
  const result = await service.analyze({
    description: 'panipuri',
    clarifications: [{ questions: prompt.clarifying_questions, answer: '6 puris with potato filling' }],
  });
  assert.equal(result.needs_clarification, false);
  assert.equal(result.items[0].quantity, '6 pieces');
  assert.equal(result.totals.calories, 225);
  assert.match(result.sources[0].url, /topdietitianalka/);
});

test('offline mode returns a graceful state rather than a server error for unsupported foods', async () => {
  const result = await createMealAgentService({ ai: null }).analyze({ description: 'kimchi jjigae' });
  assert.equal(result.is_food, false);
  assert.match(result.coach_feedback, /don’t have an offline reference/i);
});

test('offline food catalog estimates a bowl of lentil soup instead of showing the setup error', async () => {
  const result = await createMealAgentService({ ai: null }).analyze({ description: 'a bowl of lentil soup' });
  assert.equal(result.is_food, true);
  assert.equal(result.meal_type, 'lunch');
  assert.equal(result.items[0].quantity, '1 bowl (~1.5 cups)');
  assert.equal(result.totals.calories, 210);
  assert.match(result.sources[0].title, /Rutgers/);
});

test('offline food estimates handle plural names, common amount styles, and mixed foods', () => {
  const idlis = offlineFoodEstimate('two idlis', '');
  assert.equal(idlis.totals.calories, 116);
  assert.equal(idlis.items[0].quantity, '2 servings');

  const soup = offlineFoodEstimate('half a bowl of lentil soup', '');
  assert.equal(soup.totals.calories, 105);

  const mixed = offlineFoodEstimate('two bananas and one apple', '');
  assert.equal(mixed.items.length, 2);
  assert.equal(mixed.totals.calories, 305);
});

test('meal agent validates an attached image before using an offline text estimate', async () => {
  await assert.rejects(
    createMealAgentService({ ai: null }).analyze({
      description: 'rice',
      image: { mimeType: 'image/png', data: Buffer.from('not a png').toString('base64') },
    }),
    /does not match its image type/,
  );
});

test('text-only foods use the online reference lookup when the language model is unavailable', async () => {
  let lookup;
  const service = createMealAgentService({
    ai: null,
    foodEstimateService: {
      estimate: async (input) => {
        lookup = input;
        return {
          quantityText: input.quantity,
          options: [{
            fdcId: 123, name: 'Apples, raw, with skin', portionGrams: 182,
            calories: 95, proteinG: 0.5, carbsG: 25, fatG: 0.3, fiberG: 4.4, sugarG: 19,
          }],
        };
      },
    },
  });
  const result = await service.analyze({ description: 'I had an apple for breakfast' });
  assert.deepEqual(lookup, { food: 'apple', quantity: '1 medium' });
  assert.equal(result.totals.calories, 95);
  assert.match(result.sources[0].url, /food-details\/123/);
});

test('a stated pani puri piece count proceeds to the estimator', async () => {
  let called = false;
  const service = createMealAgentService({
    ai: { generateStructured: async () => { called = true; return { text: JSON.stringify(mealResponse()) }; } },
  });
  const result = await service.analyze({ description: '6 pani puri with potato filling' });
  assert.equal(called, true);
  assert.equal(result.needs_clarification, false);
});

test('grounded lookup sources are retained as references, not inferred by the model', async () => {
  let lookupRequested = false;
  const service = createMealAgentService({
    ai: {
      generateGrounded: async () => {
        lookupRequested = true;
        return { text: 'A reference lists values per serving.', candidates: [{ groundingMetadata: { groundingChunks: [{ web: { title: 'Food reference', uri: 'https://example.org/food' } }] } }] };
      },
      generateStructured: async () => ({ text: JSON.stringify(mealResponse()) }),
    },
  });
  const result = await service.analyze({ description: 'lentil soup' });
  assert.equal(lookupRequested, true);
  assert.deepEqual(result.sources, [{ title: 'Food reference', url: 'https://example.org/food' }]);
});

test('non-food input is normalized to an empty, neutral analysis', async () => {
  const service = createMealAgentService({
    ai: { generateStructured: async () => ({ text: JSON.stringify(mealResponse({
      is_food: false,
      items: [],
      totals: { calories: 12, protein_g: 2, carbs_g: 3, fat_g: 4, fiber_g: 1, sugar_g: 2 },
      health_score: 1,
      coach_feedback: 'Please describe a meal. This is sentence two. This is sentence three.',
    })) }) },
  });

  const result = await service.analyze({ description: 'hello' });
  assert.deepEqual(result.items, []);
  assert.deepEqual(result.totals, { calories: 0, protein_g: 0, carbs_g: 0, fat_g: 0, fiber_g: 0, sugar_g: 0 });
  assert.equal(result.health_score, 5);
  assert.equal(result.coach_feedback, 'Please describe a meal. This is sentence two.');
});

test('image validation rejects unsupported types and mismatched content', () => {
  assert.throws(() => validateImage({ mimeType: 'image/gif', data: 'R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw==' }), /JPEG, PNG, or WebP/);
  assert.throws(() => validateImage({ mimeType: 'image/png', data: Buffer.from('not a png').toString('base64') }), /does not match/);
});
