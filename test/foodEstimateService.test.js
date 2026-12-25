const test = require('node:test');
const assert = require('node:assert/strict');
const { parseQuantity, portionGramsFor, nutrientValue, canonicalFoodRecord } = require('../src/services/foodEstimateService');

test('food lookup requires a unit instead of silently treating a bare count as grams', () => {
  assert.throws(() => parseQuantity('1'), (error) => error.status === 422 && /Add a unit/.test(error.message));
  assert.deepEqual(parseQuantity('150 g'), { kind: 'weight', grams: 150, label: '150 g' });
});

test('food lookup accepts tablespoon and teaspoon abbreviations against USDA portions', () => {
  const tablespoon = parseQuantity('2 tbsp');
  const teaspoon = parseQuantity('1 tsp');
  const portion = (abbreviation, gramWeight) => ({
    amount: 1,
    gramWeight,
    measureUnit: { name: 'serving', abbreviation },
    portionDescription: '',
    modifier: '',
  });

  assert.equal(portionGramsFor(portion('tbsp', 15), tablespoon), 30);
  assert.equal(portionGramsFor(portion('tsp', 5), teaspoon), 5);
});

test('food lookup reads nutrient amounts from detailed USDA records', () => {
  const food = { foodNutrients: [{ nutrient: { id: 1003 }, amount: 4.2 }] };
  assert.equal(nutrientValue(food, 1003), 4.2);
  assert.equal(nutrientValue(food, 1004), null);
});

test('plain apple lookup uses the standard USDA raw-with-skin record', () => {
  assert.deepEqual(canonicalFoodRecord('apple'), {
    fdcId: 171688,
    description: 'Apples, raw, with skin',
    dataType: 'SR Legacy',
  });
});
