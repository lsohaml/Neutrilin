const test = require('node:test');
const assert = require('node:assert/strict');
const { parseQuantity, portionGramsFor } = require('../src/services/foodEstimateService');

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
