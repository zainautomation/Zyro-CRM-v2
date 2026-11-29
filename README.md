# ZY CRM

## Local development

Configure `DATABASE_URL` and `SESSION_SECRET` in `.env`, then install dependencies, apply migrations, seed the local admin, and start Next.js:

```bash
npm install
npm run db:generate
npm run db:deploy
npm run db:seed
npm run dev
```

The development seed creates `admin@zycrm.local` with password `Admin123!`. Change this account's password before using any shared or deployed environment.

## Docker Compose

Run `docker compose up --build` to start the development server with SQLite data stored in the `zycrm-data` volume. The default session secret is for local development only; set `SESSION_SECRET` in the environment when using Compose outside a private local machine.

## End-to-end tests

Install the Playwright browser once, then run the Chromium test suite:

```bash
npx playwright install chromium
npm run test:e2e
```

The test runner applies migrations and seeds a separate `e2e.db`, then starts its own server on port 3100. Existing development data is not used.
