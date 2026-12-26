# Neutrilin

**Live website:** [Open Neutrilin on GitHub Pages](https://lsohaml.github.io/Neutrilin/) *(update this URL after publishing the Pages site)*

Demo health-assistant API. It stores account and health-profile data, so it is deliberately marked **demo only** until production security, privacy, encryption, consent, retention, and applicable regulatory requirements are designed and reviewed.

## Prompt 1 setup

For this local setup, the `.env` file, PostgreSQL database, and dependencies are already configured. From the repository root, start PostgreSQL if needed, apply pending migrations, and run both the API and website with:

```sh
npm run dev
```

Open the local website URL printed by the command. To configure a fresh checkout, first copy `.env.example` to `.env`, set a unique `JWT_SECRET` and valid `DATABASE_URL`, install root and `NutriGuide` dependencies with `npm install`, and initialize the database.

Available endpoints:

- `GET /health` for API status and enabled-feature flags (no secret values)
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
- `POST /foods/analyze` for Gemini text/photo meal analysis (authenticated; JPEG, PNG, WebP up to 4 MB)
- `POST /foods/estimate` for USDA FoodData Central calorie matches
- `POST /logs`, `GET /logs?date=YYYY-MM-DD&timeZone=Asia%2FKolkata`, and `GET /logs/summary` for meal logging and daily summaries. `timeZone` is an IANA zone and defaults to UTC for API clients that omit it.

The `FoodEntry` model stores calories, estimated macros, meal type, and the complete structured Gemini response for analyzed meals. Photo bytes are sent for analysis but are not saved to the food log.

The Neutrilin frontend in `NutriGuide/` can estimate meals from text without a photo; photos are optional. With Gemini configured, it can ask follow-up questions and use web-grounded references. Without Gemini, text estimates check FoodData Central and then fall back to the built-in common-food list. Local development uses FoodData Central's shared trial key when no personal `USDA_API_KEY` is set; it is rate-limited, so use a personal key for regular lookups. Search references help but do not guarantee an exact match for a homemade or regional recipe. Nutrition and photo estimates remain approximate. Configure `GEMINI_API_KEY`, `GEMINI_MODEL=gemini-2.5-flash`, and optionally `GEMINI_WEB_SEARCH=true` in the API `.env`. See [docs/gemini-meal-agent.md](docs/gemini-meal-agent.md) for details.

Progress endpoints: `POST /progress/weight` logs a periodic weight; `GET /progress` returns the history and a clearly labeled, simple time-to-goal illustration.

## Deployment configuration

Deploy the API and UI separately. Set `CORS_ORIGIN` on the API to the deployed Neutrilin website URL, and set `VITE_API_BASE_URL` in the frontend to the deployed API URL. Use the respective `.env.example` files as starting points; never place server secrets in the frontend environment.

### Recommended production deployment

Use a managed PostgreSQL provider such as Neon, deploy the Express API as a Render Web Service, and deploy `Neutrilin/NutriGuide` as a Vercel Vite project. For the API, use build command `npm ci && npx prisma migrate deploy && npm run build`, start command `npm start`, and health-check path `/health`. Configure `DATABASE_URL`, `JWT_SECRET`, `GEMINI_API_KEY`, `GEMINI_MODEL`, and `CORS_ORIGIN` as deployment secrets. In Vercel, set `VITE_API_BASE_URL` to the complete Render API URL, such as `https://neutrilin-api.onrender.com`.

Run the initial API checks with `npm test`.

Medical information is never pre-populated. Users enter it themselves; this demo does not diagnose conditions or interpret a record as medical advice.
