# Neutrilin Gemini meal agent

Neutrilin's API sends meal text and optional JPEG, PNG, or WebP image data to Gemini on the server. The browser never receives the API key. Gemini returns a constrained meal object; the API validates it, recomputes totals from the item estimates, and stores the complete response on the food log entry.

## Configure the model

Add a Gemini API key to the root `.env` file. Keep it server-side and out of `NutriGuide/.env` and source control.

```dotenv
GEMINI_API_KEY=your-key-here
GEMINI_MODEL=gemini-2.5-flash
```

The running `npm run dev` process reads these variables at startup. Restart it after changing `.env`.

## Reusable agent instruction and JSON schema

The API exports `SYSTEM_INSTRUCTION` and `RESPONSE_SCHEMA` from `src/services/mealAgentService.js`. The schema includes the requested `is_food`, `meal_type`, `items`, `totals`, `health_score`, and `coach_feedback` fields, plus `sugar_g` per item and in the totals. The server validates the returned object before accepting it.

The system instruction sets realistic default portions, conservative image identification, non-judgmental coaching, safe handling for non-food input, and restrictions against extreme calorie advice. `health_score` is explicitly a rough meal-balance cue, never a judgment of the person.

## SDK integration

This is the core server-side call used by `createMealAgentService`. `imageBase64` must contain the base64 payload without a data-URL prefix; validate its MIME type and size before sending it.

```js
const { GoogleGenAI } = require('@google/genai');
const { SYSTEM_INSTRUCTION, RESPONSE_SCHEMA } = require('../services/mealAgentService');

const client = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
const model = process.env.GEMINI_MODEL || 'gemini-2.5-flash';

async function analyzeMeal({ description, quantity = '', image }) {
  const parts = [{
    text: `Estimate the nutrition in this meal.\nMeal description: ${description || '(identify food in photo)'}\nUser-stated amount: ${quantity || '(not specified; choose a realistic standard serving)'}`,
  }];

  if (image) {
    const allowedTypes = new Set(['image/jpeg', 'image/png', 'image/webp']);
    if (!allowedTypes.has(image.mimeType)) throw new Error('Use a JPEG, PNG, or WebP image.');
    const imageBase64 = String(image.data || '').replace(/^data:[^,]+,/, '');
    if (!imageBase64 || Buffer.from(imageBase64, 'base64').byteLength > 4 * 1024 * 1024) {
      throw new Error('Choose a readable image smaller than 4 MB.');
    }
    parts.push({
      inlineData: {
        mimeType: image.mimeType, // image/jpeg, image/png, or image/webp
        data: imageBase64,
      },
    });
  }

  const response = await client.models.generateContent({
    model,
    contents: [{ role: 'user', parts }],
    config: {
      systemInstruction: SYSTEM_INSTRUCTION,
      responseMimeType: 'application/json',
      responseSchema: RESPONSE_SCHEMA,
      temperature: 0.2,
      maxOutputTokens: 1400,
    },
  });

  return JSON.parse(response.text);
}
```

The existing UI calls authenticated `POST /foods/analyze` with `{ description, quantity, image: { mimeType, data } }`. An image is optional; text-only requests use the same response schema. It then saves the complete response through `POST /logs` using `nutritionAnalysis`. The database migration adds nullable macro columns and a JSONB copy of the structured analysis so older manual entries remain valid.

## Nutrition estimate limits

Food estimates from natural-language descriptions and photos are approximate. Images cannot reliably reveal hidden ingredients, cooking fat, brand, or exact serving weight, so Neutrilin displays the assumption and asks the user to review the result before saving it. The current Gemini response is not grounded in live nutrient-database lookups; use the separate USDA lookup for reference calorie matches.
