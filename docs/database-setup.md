# Database setup

1. Copy `.env.example` to `.env` and set `DATABASE_URL`.
2. Run `npm install`.
3. Run `npm run prisma:validate`.
4. Local development: `npm run prisma:migrate`.
5. CI/production: `npm run prisma:deploy`, then `npm run prisma:generate`.

The committed migration is under `prisma/migrations/20261223113000_init/`.
