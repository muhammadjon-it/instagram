# Database setup

1. Copy `.env.example` to `.env` and set `DATABASE_URL`.
2. Run `npm install`.
3. Run `npm run prisma:validate`.
4. Local development: `npm run prisma:migrate`.
5. CI/production: `npm run prisma:deploy`, then `npm run prisma:generate`.

After `git pull`: `npm install` (it also regenerates the Prisma client), then `npm run prisma:deploy`.

Tests: `npm test`. Integration tests create their own databases named `<db>_001_*_test`; your data is not touched.

Migrations are under `prisma/migrations/`.
