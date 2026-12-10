# GlowCare

GlowCare reads and writes catalog, shopping-bag, booking, order, review, skin-progress, authentication, and session data through the local MySQL/MariaDB `beauty` database.

## Run locally

Prerequisites:

- Node.js
- Local MySQL/MariaDB with the `beauty` database imported from `glowcare-php/database.sql`

1. Install dependencies:
   `npm install --legacy-peer-deps`
2. Copy `.env.example` to `.env` and configure `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASS`, `DB_NAME`, and a long random `SESSION_SECRET`. The database defaults use `127.0.0.1`, port `3307`, and database `beauty`.
3. Run development mode:
   `npm run dev`
4. Build and run production mode:
   `npm run build`
   `npm start`

Production health is available at `/api/health`.

The React website does not use seeded UI data or local persistence fallbacks. Authentication is backed by MySQL users and database-persisted sessions. Private account, booking, checkout, and skin-log APIs require a signed HttpOnly session cookie and CSRF token.
