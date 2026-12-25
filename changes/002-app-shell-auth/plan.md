---
status: approved
change: "002"
spec: changes/002-app-shell-auth/spec.md
created: 2026-12-24
---

# 002 — Plan

## Approach

Build the server side first: tables, password and code rules, sessions, then the `/api/auth` routes. The 001 stub `authenticate` is replaced by a real session lookup, so all 001 routes start working for signed-in users without changes. Next, a small web server and a Playwright harness make the browser path testable. The client then grows in layers: texts and language, UI kit, guest pages, session gate, menu, panels. Every task starts with a red test named `[002-ACn]`.

## Decisions

- D1 — Opaque sessions in PostgreSQL and an HttpOnly cookie. ADR: `docs/adr/0028-database-sessions.md`.
- D2 — `client/server.mjs` in front of Next.js, because Next.js rewrites hide the visitor's address from the API. ADR: `docs/adr/0029-web-front-server.md`.
- D3 — Built-in Argon2id, and email codes bound to one browser. ADR: `docs/adr/0030-password-and-email-codes.md`.
- D4 — `authenticate(headers)` returns `{ accountId, sessionId }` or `null` instead of an ID, because logout must close the sockets of that session. Handlers still get `actorId`.
- D5 — Usernames and emails are stored in lower case, as on Instagram, with a database CHECK. This makes the existing unique indexes case-insensitive for every writer.
- D6 — Names that are pages (`login`, `explore`, `reels`, `direct`, `settings` and others) are refused as taken, because the profile address is `/<username>`.
- D7 — A login attempt is counted under a row lock before the password check, and success clears the row. Parallel guesses cannot pass the limit. Keys are hashes of the username and of the address (IPv6 by /64).
- D8 — One email send at a time per address: a transaction with an advisory lock reserves the 60 seconds, the email goes out after commit, a failed send releases the reservation and keeps the old code.
- D9 — The same browser with the same email and a live code gets no new email when it resubmits the form; only its data is replaced. "Send again" makes a new code.
- D10 — Without `SMTP_URL`, development writes emails to `var/outbox/` (git-ignored) and production refuses to start. Codes never go to logs.
- D11 — The session is checked on the server inside `Suspense` with a Skeleton fallback, so a signed-in user never sees the login page flash.
- D12 — Month names and date formats are our own tables for tg, ru and en. Browsers do not all have Tajik date data.
- D13 — One CSS menu for all widths; expanding is CSS `:hover` and `:focus-within`. No screen-size check in JavaScript, so nothing jumps while loading.
- D14 — Menu links do nothing while offline, because Next.js would otherwise replace the open page with the browser's error page.
- D15 — The client is TypeScript: `.tsx` for files with JSX, `.ts` for the rest, checked by `npm run typecheck:client`. The server, `client/server.mjs` and the tests stay JavaScript.
- D16 — Client libraries chosen by the user: TanStack Query for server data, Zustand for shared screen state, Zod for forms, shadcn/ui for `shared/ui`. Server data is never copied into Zustand. ADR: `docs/adr/0031-approved-technology-stack.md`.
- D17 — The API runs on Express.js 5. T3 adds to `server/src/app.js`, not to a router of our own. Layout: `routes` → `middleware` → `controllers` → `services`.

## Contracts

- `POST /api/auth/signup` `{ email, password, username, birthDate: "YYYY-MM-DD", displayName?, language }` → 202 `{ email, expiresAt, resendInSeconds }` and cookie `ig_signup`.
- `POST /api/auth/signup/resend` → 202, same body. `POST /api/auth/signup/verify` `{ code }` → 201 `{ account }` and `ig_session`.
- `POST /api/auth/login` `{ username, password }` → 200 `{ account }`. `POST /api/auth/logout` → 200 `{ ok: true }`.
- `GET /api/auth/me` → 200 `{ account, unread? }` or 401. It renews the cookie. `unread: { messages, notifications }` comes from 007 and 009.
- Language of a signed-in user: existing `PATCH /api/profiles/:id` `{ language }`.
- New codes: 400 `VALIDATION_FAILED` with field codes `REQUIRED`, `INVALID`, `TOO_LONG`, `TOO_SHORT`, `COMMON`, `SAME_AS_USERNAME`, `TOO_YOUNG`; 409 `VALIDATION_FAILED` with `TAKEN`; 400 `CODE_INVALID`, `CODE_EXPIRED`, `CODE_ATTEMPTS_EXCEEDED`; 401 `INVALID_CREDENTIALS`; 403 `ORIGIN_NOT_ALLOWED`; 429 `CODE_TOO_SOON`, `TOO_MANY_ATTEMPTS`; 503 `MAIL_UNAVAILABLE`.
- The error envelope of ADR-0027 gains optional `retryAfterSeconds` on 429.
- Tables: `Session { tokenHash, accountId, createdAt, lastSeenAt, userAgent }`, `EmailChallenge { purpose, tokenHash, email, payload, codeHash, codeExpiresAt, attempts, usedAt, nextCodeAt }`, `LoginThrottle { usernameKey, addressKey, failures, blockedUntil }`, `Account.birthDate` (nullable for existing rows).
- For 005: `sessions.revoke(accountId)`, `throttle.clear(username)`, `challenges` with other purposes.
- WebSocket `/ws` on the web origin. Open sockets are closed on logout and by a check every 60 seconds.
- Environment: `APP_ORIGIN` (default `http://localhost:3000`, comma-separated), `SMTP_URL`, `MAIL_FROM`.

## Files

Create `server/src/routes/auth.routes.js`, `server/src/controllers/auth.controller.js`, services for auth, `server/src/mail/`, `client/server.mjs`, `client/src/features/{auth,shell}/`, pages under `client/src/app/`, `e2e/`, `playwright.config.js`, one migration, `specs/auth.md`, `specs/app-shell.md`. Modify `server/src/{app,server,config}.js`, `server/src/middleware/auth.js`, `server/src/utils/errors.js`, `server/src/services/account.js`, `client/src/shared/`, `package.json`, `client/package.json`.

## Tasks

- [x] T1 — Tables, `birthDate`, lower-case checks and migration; tests create accounts through them · AC: 002-AC8, 002-AC10 · files: prisma/schema.prisma, prisma/migrations/, server/tests/integration/002-schema.test.js
- [x] T2 — Field rules, common-password list, reserved names, age check, Argon2id · AC: 002-AC9, 002-AC30, 002-AC31 · files: server/src/services/authRules.js, server/src/services/commonPasswords.js, server/src/services/password.js, server/tests/auth-rules.test.js
- [x] T3 — Session service, real `authenticate`, visitor address, Origin check, cookies, `retryAfterSeconds` · AC: 002-AC10, 002-AC14, 002-AC15, 002-AC32, 002-AC40, 002-AC44 · files: server/src/services/sessions.js, server/src/middleware/auth.js, server/src/app.js, server/src/server.js, server/src/config.js, server/src/utils/errors.js, server/tests/helpers/env.js, server/tests/integration/002-session.test.js
- [x] T4 — Email challenges and mailer: SMTP with 10-second timeouts, outbox, three languages; adds `nodemailer` · AC: 002-AC2, 002-AC4, 002-AC5, 002-AC6, 002-AC7, 002-AC35 · files: server/src/services/challenges.js, server/src/mail/mailer.js, server/src/mail/templates.js, package.json, server/tests/integration/002-codes.test.js
- [x] T5 — Sign-up, resend and verify routes; account, profile and session in one transaction · AC: 002-AC2, 002-AC3, 002-AC8, 002-AC27, 002-AC36, 002-AC43 · files: server/src/routes/auth.routes.js, server/src/controllers/auth.controller.js, server/src/routes/index.js, server/src/services/signup.js, server/src/services/account.js, server/tests/integration/002-signup.test.js
- [x] T6 — Login with throttle, logout, me · AC: 002-AC10, 002-AC11, 002-AC12, 002-AC13, 002-AC17 · files: server/src/services/login.js, server/src/services/throttle.js, server/src/routes/auth.routes.js, server/src/controllers/auth.controller.js, server/src/routes/index.js, server/tests/integration/002-login.test.js
- [x] T7 — Live channel by session with Socket.IO (approved 2026-12-24), Origin check, closing on logout and expiry · AC: 002-AC39, 002-AC40 (live part) · files: server/src/live.js, server/src/services/sessions.js, server/src/controllers/auth.controller.js, server/src/server.js, client/server.mjs, server/tests/integration/002-live.test.js, e2e/002-live.spec.js
- [x] T8 — Web server in front of Next.js · AC: 002-AC12, 002-AC39 · files: client/server.mjs, client/package.json, package.json, server/tests/integration/002-web-server.test.js
- [x] T9 — Playwright harness: own database, own ports, outbox reader, installed Chrome, one worker · AC: 002-AC1 · files: playwright.config.js, e2e/helpers.js, e2e/002-guest.spec.js
- [x] T10 — Language: `useT`, first-visit choice from the browser, cookie, dates, all texts in three languages, a test that no key is missing; the chosen language lives in a Zustand store · AC: 002-AC16, 002-AC33, 002-AC36 · files: client/src/shared/i18n/, client/src/app/layout.tsx, client/src/features/auth/messages.ts, server/tests/i18n.test.js, e2e/002-language.spec.js
- [x] T11 — UI kit and colours from `DESIGN-TZ.md`: button, input, select, modal, toast, skeleton, built from shadcn/ui; the user sees its helper packages before they are installed · AC: 002-AC29, 002-AC42 · files: client/src/shared/ui/, client/src/app/globals.css
- [x] T12 — Login page; form checked with Zod, request sent with TanStack Query · AC: 002-AC1, 002-AC10, 002-AC11, 002-AC12, 002-AC26 · files: client/src/app/(guest)/login/page.tsx, client/src/features/auth/LoginForm.tsx, client/src/shared/api/client.ts, e2e/002-guest.spec.js
- [x] T13 — Sign-up page and code step; same Zod and TanStack Query pattern · AC: 002-AC2, 002-AC3, 002-AC4, 002-AC5, 002-AC6, 002-AC7, 002-AC8, 002-AC9, 002-AC27, 002-AC30, 002-AC31, 002-AC35 · files: client/src/app/(guest)/signup/page.tsx, client/src/features/auth/SignupForm.tsx, client/src/features/auth/CodeForm.tsx, e2e/002-signup.spec.js
- [x] T14 — Session gate, Skeleton, error page with retry, re-check on navigation and on the Back button; `GET /api/auth/me` through TanStack Query · AC: 002-AC13, 002-AC14, 002-AC17, 002-AC26, 002-AC45 · files: client/src/app/(app)/layout.tsx, client/src/app/(guest)/layout.tsx, client/src/app/error.tsx, client/src/features/auth/SessionProvider.tsx, e2e/002-session.spec.js
- [x] T15 — Menu for three widths, expanding, active and hover states, unread badges · AC: 002-AC18, 002-AC19, 002-AC20, 002-AC21, 002-AC25, 002-AC38, 002-AC46 · files: client/src/features/shell/, e2e/002-shell.spec.js
- [x] T16 — Notifications panel, Create, More, empty Home, "not ready yet" pages; the open panel lives in a Zustand store · AC: 002-AC16, 002-AC22, 002-AC23, 002-AC24, 002-AC34, 002-AC37 · files: client/src/features/shell/, client/src/app/(app)/, client/src/app/(guest)/password/reset/page.tsx, e2e/002-panels.spec.js
- [x] T17 — Offline bar and safe menu links · AC: 002-AC41 · files: client/src/features/shell/OfflineBar.tsx, client/src/features/shell/NavLink.tsx, e2e/002-offline.spec.js
- [x] T18 — Walk at 360 and 1440 pixels in three languages, keyboard walk, screenshots, living specs and start guide · AC: 002-AC28, 002-AC29, 002-AC42 · files: e2e/002-layout.spec.js, specs/auth.md, specs/app-shell.md, specs/server-database-storage.md, docs/STRUCTURE.md, docs/database-setup.md

## Coverage matrix

"API" tests run against real PostgreSQL with a controlled clock. "Browser" tests run in Playwright and save a screenshot.

| AC | Task | Proven by |
|---|---|---|
| 002-AC1 | T9, T12 | browser `[002-AC1] guest sees the login page` |
| 002-AC2 | T4, T5, T13 | API and browser `[002-AC2] sign-up sends a code in the chosen language` |
| 002-AC3 | T5, T13 | API and browser `[002-AC3] right code creates a Personal Public account and opens Home` |
| 002-AC4 | T4, T13 | API `[002-AC4] wrong, old, used and other-purpose codes are refused` |
| 002-AC5 | T4, T13 | API `[002-AC5] fifth wrong code kills the code` |
| 002-AC6 | T4, T13 | API `[002-AC6] new code after 60 seconds replaces the old one` |
| 002-AC7 | T4, T13 | API and browser `[002-AC7] failed email keeps the form and allows retry` |
| 002-AC8 | T1, T5, T13 | API `[002-AC8] taken name or email, also after the code was sent` |
| 002-AC9 | T2, T13 | unit and browser `[002-AC9] empty and invalid fields` |
| 002-AC10 | T1, T3, T6, T12 | API and browser `[002-AC10] login survives a refresh` |
| 002-AC11 | T6, T12 | API `[002-AC11] same answer for unknown name and wrong password` |
| 002-AC12 | T6, T8, T12 | API `[002-AC12] growing block per name and address, parallel guesses, forged address` |
| 002-AC13 | T6, T14 | API and browser `[002-AC13] logout ends the session on the server` |
| 002-AC14 | T3, T14 | API and browser `[002-AC14] no session opens login` |
| 002-AC15 | T3 | API `[002-AC15] another account ID in the request is ignored` |
| 002-AC16 | T10, T16 | browser `[002-AC16] language switch keeps typed text and is saved` |
| 002-AC17 | T6, T14 | browser `[002-AC17] account language wins after login` |
| 002-AC18 | T15 | browser `[002-AC18] 1200 px and wider` |
| 002-AC19 | T15 | browser `[002-AC19] 768 and 1199 px` |
| 002-AC20 | T15 | browser `[002-AC20] 767 px and narrower` |
| 002-AC21 | T15 | browser `[002-AC21] menu opens sections and marks the active one` |
| 002-AC22 | T16 | browser `[002-AC22] notifications panel, Esc, phone page` |
| 002-AC23 | T16 | browser `[002-AC23] Create shows four choices` |
| 002-AC24 | T16 | browser `[002-AC24] More on three widths` |
| 002-AC25 | T15 | browser `[002-AC25] badge for 3, none for 0` with a mocked `unread` |
| 002-AC26 | T12, T14 | browser `[002-AC26] server down shows retry and keeps the form` |
| 002-AC27 | T5, T13 | API and browser `[002-AC27] double click makes one code and one account` |
| 002-AC28 | T18 | browser `[002-AC28] no clipped text at 360 and 1440 in tg, ru, en` |
| 002-AC29 | T11, T18 | browser `[002-AC29] keyboard focus, labels and names` |
| 002-AC30 | T2, T13 | unit `[002-AC30] username and password rules` |
| 002-AC31 | T2, T13 | unit and API `[002-AC31] younger than 13 gets no code` |
| 002-AC32 | T3 | API and browser `[002-AC32] session stays after closing the browser` |
| 002-AC33 | T10 | browser `[002-AC33] first visit uses the browser language or Tajik` |
| 002-AC34 | T16 | browser `[002-AC34] unfinished sections say so and lead back` |
| 002-AC35 | T4, T13 | API `[002-AC35] no second email within 60 seconds, failed send does not count` |
| 002-AC36 | T5, T10 | browser `[002-AC36] guest language goes to the new account` |
| 002-AC37 | T16 | browser `[002-AC37] empty Home` |
| 002-AC38 | T15 | browser `[002-AC38] hover differs from normal and active` |
| 002-AC39 | T7, T8 | API `[002-AC39] socket belongs to the session and closes with it` |
| 002-AC40 | T3, T7 | API `[002-AC40] foreign Origin is refused for HTTP and WebSocket` |
| 002-AC41 | T17 | browser `[002-AC41] offline bar, page stays, bar goes away` |
| 002-AC42 | T11, T18 | browser `[002-AC42] colours and sizes match DESIGN-TZ` and screenshots shown to the user |
| 002-AC43 | T5 | API `[002-AC43] last form of the same browser wins, another browser's code does not` |
| 002-AC44 | T3 | API `[002-AC44] session ends after a year without activity` |
| 002-AC45 | T14 | browser `[002-AC45] skeleton and no login flash` with a slowed API |
| 002-AC46 | T15 | browser `[002-AC46] menu expands on hover and focus` |

Must NOT: an API test signs up, logs in and fails on purpose, then searches logs, answers and tables for the password, code and session token, and checks that another user sees neither email nor birth date.

## Risks

- The developer's SSD reports bad blocks, and `node.exe` itself fails to read; `Intl` crashes Node.js there. Node.js must be reinstalled and the disk checked before T1, otherwise test results cannot be trusted.
- Node.js older than 24.7 has no built-in Argon2id. `engines` and a clear start-up message cover this; both developers need the version.
- Real email needs a Gmail address with an app password in `.env`, which only the user can add. Tests use the outbox; one real email is checked by hand.
- A stranger can request codes for many addresses and use up the free email limit. The TZ sets no limit per network address, so this is only reported.
- A forged header is trusted only from loopback. A future public proxy on another machine needs its own setting.
- Little free memory on the development computer: Playwright runs one worker against a production build.
- 001 tests use a test `authenticate`; its return value changes in T3, so the helper changes with it.

## Log

- 2026-12-24 — created. Checked before writing: visitor address through Next.js, WebSocket pipe, built-in Argon2id.
- 2026-12-24 — client moved from JavaScript to TypeScript at the user's request: D15 added, client file names in T10, T12, T13, T14, T16 and T17 changed. Scope and ACs are the same.
- 2026-12-24 — D16 and D17 added after the user confirmed the stack; T4, T10–T14 and T16 name the library they use. Express is already in place. Scope and ACs are the same.
- 2026-12-24 — the user removed `ws` and `sharp` and asked for routes, controllers and middleware. File names updated. T7 is on hold, so 002-AC39 and the live part of 002-AC40 cannot be met until a technology is chosen; the spec is unchanged.
- 2026-12-24 — T1–T6 done on `muhammadjon`: 107 server tests pass. New files beside the plan: `middleware/checkOrigin.js`, `utils/{cookies,address}.js`, `db/lock.js`, `mail/templates.js`. The fifth wrong login already answers 429 with the waiting time. Gmail accepted one real code email. `npm audit` reports 4 findings inside the Prisma 6 command-line tool; the fix is Prisma 8, not applied.
- 2026-12-24 — T8 done, except the `/ws` pipe, which waits with T7. `/api` goes from `client/server.mjs` straight to the API, not through a Next.js rewrite. Ports: `WEB_PORT` (3000), `API_URL`. Checked with real Next.js in development and production, live reload included.
- 2026-12-24 — T10 done: `zustand` installed, `useT`, `useLocale`, `LanguageSelect`, cookie `ig_lang`, dates and auth and error texts in tg, ru and en. Checked by hand-run script in Chrome; `e2e/002-language.spec.js` waits for the T9 harness, which the user moved after the first pages. Saving the language to the account is T16.
- 2026-12-24 — the user approved `radix-ui`, `lucide-react`, `class-variance-authority` and `cn`; installed with TanStack Query and Zod. T9, T11 and T12 done, 10 browser tests pass in `e2e/002-login.spec.js` (it also covers T10's language switch). The outbox reader of T9 comes with T13, where it is first needed. A simple Home with the user's name and logout exists already; the server-side gate, the redirect of a signed-in user away from `/login` and the Back button are T14. `/signup` and `/forgot-password` show "Not ready yet".
- 2026-12-24 — T13–T18 done. Differences from the plan: login, sign-up and logout open the next page with a full load, so nothing of the previous user stays in the browser's memory; the 002 language and offline tests live in `002-login`, `002-shell` and `002-errors` instead of files of their own; the profile stub is `app/(app)/[username]/page.tsx` and 003 replaces its content but keeps `PhoneMore`. Evidence: `evidence.md`. Open: T7 (AC39 and the live part of AC40).
- 2026-12-24 — T7 done with Socket.IO after the user approved it. The path is `/api/socket`, not `/ws`, so one rule sends all of `/api` to the API. No event is sent yet and the client has no Socket.IO code: both come with 009.
