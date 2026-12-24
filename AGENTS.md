# Instagram

Full-stack web project. Check the API and database separately from the web profile. Check UI changes in the browser. A visible AC needs a screenshot.
Write project documents in Tajik. Support tg, ru and en in the interface with a persistent language selector.
Type: web · base branch: `main` · client-facing language: `tg`.
The flow (idea → TZ → spec → plan → build → verify → archive) lives in the local Codex aw skills; see `docs/WORKFLOW.md`.

## Start here (any AI assistant)
1. Run `git branch --show-current`: `muhammadjon` is Muhammadjon's work, `vahob` is Vahob's. On any other branch ask who you are working with.
2. Read `PROGRESS.md`: what works, the next step of each person, what waits for an answer. Then the plan it names. Unchecked `- [ ] Tn` lines are what is left.
3. Run `git status` and `git log --oneline -10`. Do not redo finished tasks and do not ask the user to explain the project again.
4. Say in two or three sentences in Tajik where the work stopped and what comes next, then continue from there.

After each finished task, in the same commit: tick it in the plan, add a Log line, and update your person's section in `PROGRESS.md`. The next assistant sees only what is written there.

Answer in Tajik (Cyrillic), in plain words: the users are learning and must be able to explain everything at the exam.

## Commands
- First setup: `docs/database-setup.md`. Install: `npm install` and `npm install --prefix client`.
- Run in two terminals: `npm run dev:server` (port 4000) and `npm run dev:client` (http://localhost:3000).
- Check before a commit: `npm test`, `npm run typecheck:client`, `npm run build:client`, then `npm run test:e2e` (real Chrome, own database). Format changed code with `npx prettier@3 --write <files>`.
- Create or update the local database: `npm run db:local` (safe to repeat, after every merge). New migration: `npm run prisma:migrate -- --name <name>`.

## Two people, one project
- Each person commits only to their own branch and edits only their own folders (`docs/STRUCTURE.md`). If the partner's folder needs a change, tell the user to ask the partner.
- Before editing `prisma/`, `shared/`, `package.json` or another shared file, remind the user to tell the partner, and keep the change small.
- Start of the day: `git fetch`, then `git merge origin/main`. Bring small finished parts to `main` often, through a Pull Request.
- For now each person uses the PostgreSQL on their own computer; Neon is switched off until the end of the project, do not turn it on without a yes. Tables and demo data are the same for both because they come from the same SQL: `prisma/migrations/` and `prisma/seed.sql`. Never run `migrate reset`, `db push` or `prisma migrate dev` directly, and never delete or bulk-change its data without a yes from the user. Tests use only `LOCAL_DATABASE_URL`.
- Never print, commit or ask to paste in chat the `.env` values. If a password appears in chat, tell the user to change it.

## Hard rules (and why)
- Never edit `workflow.config.json`, `.env*`, `dist/`, `docs/WORKFLOW.md` by hand — config is the user's decision, the rest is secret or generated.
- Use personal branches (`muhammadjon` and `vahob`) with an approved plan. Keep main for reviewed merges.
- Never approve a spec, plan or TZ on the user's behalf — only the user approves.
- Never invent business rules or answers for the client; ask, or mark `[ASSUMPTION]` — a guess in the TZ becomes a bug later.
- Use only the technologies in `docs/TECHNOLOGIES.md`. Client: Next.js, TypeScript (`.tsx`), Tailwind, TanStack Query, Zustand, Zod, shadcn/ui. Server: JavaScript, Express.js, PostgreSQL, Prisma. Never swap one silently, in code or in a plan.
- Before adding anything new, explain to the user in Tajik what it is, where exactly it goes, why, what happens without it, with proof, and wait for an explicit yes.
- Secrets live in environment variables; `.mcp.json` and settings hold `${ENV_VAR}` references only.
- Every behaviour change has a test named `[NNN-ACn] …` — evidence is checked by ID.
- Do not push, merge or change GitHub settings without an explicit "go".

## Where to find what
- Mandatory technologies and the rule for new ones: `docs/TECHNOLOGIES.md`.
- Folder structure and who owns what: `docs/STRUCTURE.md`.
- Current state: `PROGRESS.md` and `changes/NNN-*/` (spec.md, plan.md, evidence.md).
- Client requirements: `tz/TZ.md`, `tz/features.md`, `tz/discovery.md`; raw client input in `tz/inputs/`.
- Truth about the system: `specs/<capability>.md`. Why something was decided: `docs/adr/`.
- Finished changes: `changes/archive/` (grep only).
- Area-specific rules live in the nearest AGENTS.md.

## Compact instructions
When compacting, keep: the active change (NNN and its status), the current task (Tn) and its ACs, the failing tests and
their output lines, and the decisions made this session (with the reason). Drop file dumps and exploration logs.
