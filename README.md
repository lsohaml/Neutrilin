# Neutrilin

Demo health-assistant API. It stores account and health-profile data, so it is deliberately marked **demo only** until production security, privacy, encryption, consent, retention, and applicable regulatory requirements are designed and reviewed.

## Prompt 1 setup

For this local setup, the `.env` file, PostgreSQL database, and dependencies are already configured. From the repository root, start PostgreSQL if needed, apply pending migrations, and run both the API and website with:

```sh
npm run dev
```

Open the local website URL printed by the command. To configure a fresh checkout, first copy `.env.example` to `.env`, set a unique `JWT_SECRET` and valid `DATABASE_URL`, install root and `NutriGuide` dependencies with `npm install`, and initialize the database.

Available endpoints:

- `GET /health`
- `POST /auth/signup` with `email` and `password`
- `POST /auth/login` with `email` and `password`
- `GET /health/me` with `Authorization: Bearer <token>`
- `POST` / `GET /profile` to save or retrieve body measurements and activity level
- `POST /profile/medical-record` for a user to enter their own medical-record summary
- `POST` / `DELETE /profile/medical-conditions` to manage self-reported conditions
- `POST` / `GET /profile/goal` to save or retrieve a desired weight or BMI
- `GET /calorie-target` for an explainable, safety-bounded daily calorie estimate
- `GET /nutrient-flags` for conservative nutrition considerations tied to conditions the user entered
- `GET /suggestions` for cached, data-grounded AI wellness suggestions (requires `GEMINI_API_KEY`)
- `POST /logs`, `GET /logs?date=`, and `GET /logs/summary?date=` for manual meal logging and calorie budget tracking

The `FoodEntry` model stores each reviewed food estimate with its calorie total.

The Neutrilin frontend in `NutriGuide/` estimates a logged portion: enter a food and amount, review USDA FoodData Central matches, then choose one before it is added to the log. The in-house Neutrilin Food Agent parses supported quantities and calculates calories from USDA food and portion data; it does not need a Gemini key. Estimates can vary with preparation and portion size. Set `USDA_API_KEY` for food lookup; `DEMO_KEY` is provided only for initial exploration and has lower rate limits. `GEMINI_API_KEY` remains required for wellness suggestions.

Progress endpoints: `POST /progress/weight` logs a periodic weight; `GET /progress` returns the history and a clearly labeled, simple time-to-goal illustration.

## Deployment configuration

Deploy the API and UI separately. Set `CORS_ORIGIN` on the API to the deployed Neutrilin website URL, and set `VITE_API_BASE_URL` in the frontend to the deployed API URL. Use the respective `.env.example` files as starting points; never place server secrets in the frontend environment.

### Recommended production deployment

Use a managed PostgreSQL provider such as Neon, deploy the Express API as a Render Web Service, and deploy `Neutrilin/NutriGuide` as a Vercel Vite project. For the API, use build command `npm ci && npx prisma migrate deploy && npm run build`, start command `npm start`, and health-check path `/health`. Configure `DATABASE_URL`, `JWT_SECRET`, `GEMINI_API_KEY`, `GEMINI_MODEL`, and `CORS_ORIGIN` as deployment secrets. In Vercel, set `VITE_API_BASE_URL` to the complete Render API URL, such as `https://neutrilin-api.onrender.com`.

Run the initial API checks with `npm test`.

Medical information is never pre-populated. Users enter it themselves; this demo does not diagnose conditions or interpret a record as medical advice.
