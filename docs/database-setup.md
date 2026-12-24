# Database setup

1. Copy `.env.example` to `.env` and set `DATABASE_URL`.
2. Run `npm install`.
3. Run `npm run prisma:validate`.
4. Local development: `npm run prisma:migrate`.
5. CI/production: `npm run prisma:deploy`, then `npm run prisma:generate`.

Баъди `git pull`: `npm install`, баъд `npm run prisma:deploy`.

Санҷишҳо: `npm test`. Онҳо базаҳои худро бо номи `<db>_001_*_test` месозанд, ба маълумоти шумо даст намерасонанд.

Migration-ҳо дар `prisma/migrations/` мебошанд.
