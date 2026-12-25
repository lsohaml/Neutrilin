const { notFoundError, serviceUnavailable, unprocessable } = require('../utils/errors');

const API_ROOT = 'https://api.nal.usda.gov/fdc/v1';
const MAX_RESULTS = 6;
const CACHE_TTL_MS = 6 * 60 * 60 * 1000;
const CACHE_LIMIT = 500;

function parseQuantity(input) {
  const text = String(input).trim().toLowerCase().replace(/,/g, '');
  const match = text.match(/^(\d+(?:\.\d+)?|\.\d+)\s*(.*?)$/);
  if (!match || Number(match[1]) <= 0) {
    throw unprocessable('Enter an amount such as “150 g”, “1 cup”, or “2 slices”.');
  }
  const amount = Number(match[1]);
  const unit = match[2].trim().replace(/\.$/, '');
  if (!unit) {
    throw unprocessable('Add a unit to the amount, such as “150 g”, “1 cup”, or “1 serving”.');
  }
  if (/^(g|gram|grams|kg|kilogram|kilograms|mg|oz|ounce|ounces|lb|lbs|pound|pounds)$/.test(unit)) {
    const factor = { kg: 1000, kilogram: 1000, kilograms: 1000, mg: 0.001, oz: 28.3495, ounce: 28.3495, ounces: 28.3495, lb: 453.592, lbs: 453.592, pound: 453.592, pounds: 453.592 }[unit] || 1;
    return { kind: 'weight', grams: amount * factor, label: input.trim() };
  }
  return { kind: 'measure', amount, unit: unit.replace(/s$/, ''), originalUnit: unit, label: input.trim() };
}

function calorieValue(food) {
  const nutrient = (food.foodNutrients || []).find((item) => {
    const name = (item.nutrientName || item.nutrient?.name || '').toLowerCase();
    return name === 'energy' && /kcal/i.test(item.unitName || item.nutrient?.unitName || '');
  }) || (food.foodNutrients || []).find((item) => item.nutrientId === 1008 || item.nutrient?.id === 1008);
  const value = Number(nutrient?.value ?? nutrient?.amount);
  return Number.isFinite(value) && value >= 0 ? value : null;
}

function nutrientValue(food, id) {
  const nutrient = (food.foodNutrients || []).find((item) => Number(item.nutrientId ?? item.nutrient?.id) === id);
  const value = Number(nutrient?.value ?? nutrient?.amount);
  return Number.isFinite(value) && value >= 0 ? value : null;
}

function normalize(text) {
  return String(text || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

function canonicalFoodRecord(query) {
  if (/^apples?(?: raw)?(?: with skin)?$/.test(normalize(query))) {
    return { fdcId: 171688, description: 'Apples, raw, with skin', dataType: 'SR Legacy' };
  }
  return null;
}

function portionGramsFor(portion, parsed) {
  const grams = Number(portion.gramWeight);
  if (!(grams > 0)) return null;
  const unitName = normalize(portion.measureUnit?.name || '');
  const abbreviation = normalize(portion.measureUnit?.abbreviation || '');
  const description = normalize(`${portion.portionDescription || ''} ${portion.modifier || ''}`);
  const requested = parsed.unit;
  const unitAliases = {
    cup: ['cup', 'cups'], tablespoon: ['tablespoon', 'tbsp'], tbsp: ['tablespoon', 'tbsp'],
    teaspoon: ['teaspoon', 'tsp'], tsp: ['teaspoon', 'tsp'],
    slice: ['slice', 'slices'], piece: ['piece', 'pieces'], serving: ['serving', 'portion'],
    medium: ['medium'], large: ['large'], small: ['small'], clove: ['clove', 'cloves'],
    patty: ['patty', 'patties'], fillet: ['fillet', 'filet'], handful: ['handful'],
    bowl: ['bowl'], can: ['can'], ounce: ['ounce', 'oz'], gram: ['gram', 'g'],
  };
  const candidates = unitAliases[requested] || [requested];
  const haystack = `${unitName} ${abbreviation} ${description}`;
  if (!candidates.some((alias) => haystack.split(' ').includes(alias))) return null;
  const portionAmount = Number(portion.amount) || 1;
  return (parsed.amount / portionAmount) * grams;
}

async function fetchJson(url, options) {
  let response;
  try {
    response = await fetch(url, { ...options, signal: AbortSignal.timeout(12000) });
  } catch {
    throw serviceUnavailable('Could not reach USDA FoodData Central. Check your internet connection and try again.');
  }
  if (response.status === 429) throw serviceUnavailable('USDA search limit reached. Try again later or configure your own USDA_API_KEY.');
  if (!response.ok) {
    const body = await response.text();
    let detail = '';
    try {
      const parsed = JSON.parse(body);
      detail = parsed.message || parsed.error || parsed.errors?.join('; ') || '';
    } catch {
      detail = body.slice(0, 240);
    }
    const stage = new URL(url).pathname.endsWith('/search') ? 'food search' : 'food details';
    throw serviceUnavailable(`USDA ${stage} request failed (${response.status})${detail ? `: ${detail}` : '.'}`);
  }
  return response.json();
}

function createFoodEstimateService({ apiKey = process.env.USDA_API_KEY || (process.env.NODE_ENV === 'development' ? 'DEMO_KEY' : '') } = {}) {
  const cache = new Map();
  return {
    async estimate({ food, quantity }) {
      if (!apiKey) throw serviceUnavailable('Food lookup is not configured. Add a USDA_API_KEY to the server environment.');
      const parsed = parseQuantity(quantity);
      const cacheKey = `${food.trim().toLowerCase()}|${parsed.label.toLowerCase()}`;
      const cached = cache.get(cacheKey);
      if (cached && cached.expiresAt > Date.now()) return cached.result;
      if (cached) cache.delete(cacheKey);
      const canonical = canonicalFoodRecord(food);
      let foods;
      if (canonical) {
        foods = [canonical];
      } else {
        const searchUrl = new URL(`${API_ROOT}/foods/search`);
        searchUrl.searchParams.set('api_key', apiKey);
        const search = await fetchJson(searchUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            query: food,
            pageSize: MAX_RESULTS,
            dataType: ['SR Legacy', 'Survey (FNDDS)', 'Foundation'],
          }),
        });
        const dataTypeOrder = { 'SR Legacy': 0, 'Survey (FNDDS)': 1, Foundation: 2 };
        foods = (search.foods || [])
          .filter((item) => calorieValue(item) !== null)
          .sort((a, b) => (dataTypeOrder[a.dataType] ?? 9) - (dataTypeOrder[b.dataType] ?? 9));
      }
      if (!foods.length) throw notFoundError(`No USDA calorie matches found for “${food}”. Try a simpler food name.`);

      const detailUrl = new URL(`${API_ROOT}/foods`);
      detailUrl.searchParams.set('api_key', apiKey);
      const details = await fetchJson(detailUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ fdcIds: foods.map((item) => item.fdcId) }),
      });
      const byId = new Map((details || []).map((item) => [item.fdcId, item]));
      let options;
      if (parsed.kind === 'weight') {
        options = foods.map((item) => ({ item: byId.get(item.fdcId) || item, grams: parsed.grams }));
      } else {
        options = foods.map((item) => {
          const detail = byId.get(item.fdcId) || item;
          const portion = (detail.foodPortions || []).map((p) => ({ portion: p, grams: portionGramsFor(p, parsed) }))
            .find((candidate) => candidate.grams > 0);
          return portion ? { item: detail, grams: portion.grams, portion: portion.portion } : null;
        }).filter(Boolean);
        if (!options.length) {
          throw unprocessable(`USDA has no matching “${parsed.originalUnit}” portion for these results. Enter the amount in grams, or try a clearer unit such as cups, slices, or pieces.`);
        }
      }

      const result = {
        searchTerm: food,
        quantityText: parsed.label,
        source: 'USDA FoodData Central',
        options: options.map(({ item, grams, portion }) => {
          const per100g = calorieValue(item);
          const scaledNutrient = (id) => {
            const value = nutrientValue(item, id);
            return value === null ? null : Number(((value * grams) / 100).toFixed(1));
          };
          return {
            fdcId: item.fdcId,
            name: item.description,
            dataType: item.dataType,
            portionGrams: Math.round(grams),
            portionDescription: portion?.portionDescription || portion?.modifier || null,
            caloriesPer100g: Math.round(per100g * 10) / 10,
            calories: Math.round((per100g * grams) / 100),
            proteinG: scaledNutrient(1003),
            fatG: scaledNutrient(1004),
            carbsG: scaledNutrient(1005),
            fiberG: scaledNutrient(1079),
            sugarG: scaledNutrient(2000),
          };
        }),
      };
      if (cache.size >= CACHE_LIMIT) cache.delete(cache.keys().next().value);
      cache.set(cacheKey, { result, expiresAt: Date.now() + CACHE_TTL_MS });
      return result;
    },
  };
}

module.exports = { createFoodEstimateService, parseQuantity, portionGramsFor, nutrientValue, canonicalFoodRecord };
