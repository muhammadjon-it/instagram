# 002 — Сабти ном, вуруд, забон ва менюи асосӣ

## Чӣ ва чаро
Меҳмон аккаунт месозад, почтаашро бо рамз тасдиқ мекунад, медарояд ва мебарояд. Баъди вуруд менюи Instagram-ро дар компютер ва телефон ба тоҷикӣ, русӣ ё англисӣ мебинад. Ҳамаи вазифаҳои дигар дар дохили ҳамин меню ва бо ҳамин сессия сохта мешаванд.

Қисми сервер (T1–T6, T8, T10) аллакай дар `main` аст. Ин PR саҳифаҳо, меню, канали зинда, тестҳои браузер ва ислоҳҳои баррасиро меорад.

## Чӣ тавр
- Сессия дар база, cookie HttpOnly (ADR-0028). Сервери веб дар пеши Next.js (ADR-0029). Argon2id ва рамзи Email (ADR-0030). Технологияҳо (ADR-0031).
- Канали зинда: Socket.IO дар `/api/socket`, ба сессия баста. Паёмҳоро 009 мефиристад.

## Шартҳо
| AC | Status | Evidence |
|---|---|---|
| 002-AC1 | ✅ | `integration/002-web-server.test.js`, `e2e/002-login.spec.js`; скриншот `002-AC1.png` |
| 002-AC2 | ✅ | `tests/mailer.test.js`, `integration/002-signup.test.js`, `e2e/002-signup.spec.js`; скриншот `002-AC2.png` |
| 002-AC3 | ✅ | `integration/002-signup.test.js`, `e2e/002-signup.spec.js`; скриншот `002-AC3.png` |
| 002-AC4 | ✅ | `integration/002-schema.test.js`, `integration/002-signup.test.js`, `e2e/002-signup.spec.js`; скриншот `002-AC4.png` |
| 002-AC5 | ✅ | `integration/002-signup.test.js`, `e2e/002-signup.spec.js`; скриншот `002-AC5.png` |
| 002-AC6 | ✅ | `integration/002-signup.test.js`, `e2e/002-signup.spec.js` |
| 002-AC7 | ✅ | `tests/mailer.test.js`, `integration/002-signup.test.js`, `e2e/002-signup.spec.js`; скриншот `002-AC7.png` |
| 002-AC8 | ✅ | `integration/002-schema.test.js`, `integration/002-signup.test.js`, `e2e/002-signup.spec.js`; скриншот `002-AC8.png` |
| 002-AC9 | ✅ | `tests/auth-rules.test.js`, `integration/002-signup.test.js`, `e2e/002-signup.spec.js`; скриншот `002-AC9.png` |
| 002-AC10 | ✅ | `tests/auth-rules.test.js`, `integration/002-login.test.js`, `integration/002-schema.test.js`, `integration/002-session.test.js`, `integration/002-signup.test.js`, `integration/002-web-server.test.js`, `e2e/002-login.spec.js`; скриншот `002-AC10.png` |
| 002-AC11 | ✅ | `tests/auth-rules.test.js`, `integration/002-login.test.js`, `e2e/002-login.spec.js`; скриншот `002-AC11.png` |
| 002-AC12 | ✅ | `integration/002-login.test.js`, `integration/002-schema.test.js`, `integration/002-session.test.js`, `integration/002-web-server.test.js`, `e2e/002-login.spec.js`; скриншот `002-AC12.png` |
| 002-AC13 | ✅ | `integration/002-login.test.js`, `integration/002-session.test.js`, `e2e/002-session.spec.js`; скриншот `002-AC13.png` |
| 002-AC14 | ✅ | `integration/002-session.test.js`, `integration/002-web-server.test.js`, `e2e/002-session.spec.js`; скриншот `002-AC14.png` |
| 002-AC15 | ✅ | `integration/002-session.test.js` |
| 002-AC16 | ✅ | `tests/i18n.test.js`, `e2e/002-login.spec.js`, `e2e/002-shell.spec.js`; скриншот `002-AC16.png` |
| 002-AC17 | ✅ | `integration/002-login.test.js`, `e2e/002-session.spec.js`; скриншот `002-AC17.png` |
| 002-AC18 | ✅ | `e2e/002-shell.spec.js`; скриншот `002-AC18.png` |
| 002-AC19 | ✅ | `e2e/002-shell.spec.js`; скриншот `002-AC19.png` |
| 002-AC20 | ✅ | `e2e/002-shell.spec.js`; скриншот `002-AC20.png` |
| 002-AC21 | ✅ | `e2e/002-shell.spec.js`; скриншот `002-AC21.png` |
| 002-AC22 | ✅ | `e2e/002-shell.spec.js`; скриншот `002-AC22.png` |
| 002-AC23 | ✅ | `e2e/002-shell.spec.js`; скриншот `002-AC23.png` |
| 002-AC24 | ✅ | `e2e/002-shell.spec.js`; скриншот `002-AC24.png` |
| 002-AC25 | ✅ | `e2e/002-shell.spec.js`; скриншот `002-AC25.png` |
| 002-AC26 | ✅ | `integration/002-web-server.test.js`, `e2e/002-errors.spec.js`, `e2e/002-login.spec.js`; скриншот `002-AC26.png` |
| 002-AC27 | ✅ | `integration/002-signup.test.js`, `e2e/002-signup.spec.js`; скриншот `002-AC27.png` |
| 002-AC28 | ✅ | `e2e/002-layout.spec.js`, `e2e/002-login.spec.js`; скриншот `002-AC28-en-1440.png`, `002-AC28-en-360.png`, `002-AC28-ru-1440.png`, `002-AC28-ru-360.png`, `002-AC28-tg-1440.png`, `002-AC28-tg-360.png` |
| 002-AC29 | ✅ | `e2e/002-layout.spec.js`, `e2e/002-login.spec.js`; скриншот `002-AC29.png` |
| 002-AC30 | ✅ | `tests/auth-rules.test.js`, `tests/signup-form.test.js`, `e2e/002-signup.spec.js`; скриншот `002-AC30.png` |
| 002-AC31 | ✅ | `tests/auth-rules.test.js`, `integration/002-schema.test.js`, `integration/002-signup.test.js`, `e2e/002-signup.spec.js`; скриншот `002-AC31.png` |
| 002-AC32 | ✅ | `integration/002-session.test.js`, `e2e/002-session.spec.js` |
| 002-AC33 | ✅ | `tests/i18n.test.js`, `e2e/002-errors.spec.js`; скриншот `002-AC33.png` |
| 002-AC34 | ✅ | `e2e/002-shell.spec.js`; скриншот `002-AC34.png` |
| 002-AC35 | ✅ | `integration/002-signup.test.js`, `e2e/002-signup.spec.js`; скриншот `002-AC35.png` |
| 002-AC36 | ✅ | `tests/i18n.test.js`, `integration/002-signup.test.js`, `e2e/002-signup.spec.js`; скриншот `002-AC36.png` |
| 002-AC37 | ✅ | `e2e/002-shell.spec.js`; скриншот `002-AC37.png` |
| 002-AC38 | ✅ | `e2e/002-shell.spec.js`; скриншот `002-AC38.png` |
| 002-AC39 | ✅ | `integration/002-live.test.js`, `e2e/002-live.spec.js` |
| 002-AC40 | ✅ | `integration/002-live.test.js`, `integration/002-login.test.js`, `integration/002-session.test.js`, `integration/002-web-server.test.js` |
| 002-AC41 | ✅ | `e2e/002-shell.spec.js`; скриншот `002-AC41.png` |
| 002-AC42 | ✅ | `e2e/002-layout.spec.js`, `e2e/002-shell.spec.js`; скриншот `002-AC42.png` |
| 002-AC43 | ✅ | `integration/002-signup.test.js` |
| 002-AC44 | ✅ | `integration/002-session.test.js` |
| 002-AC45 | ✅ | `e2e/002-session.spec.js`; скриншот `002-AC45.png` |
| 002-AC46 | ✅ | `e2e/002-shell.spec.js`; скриншот `002-AC46.png` |

## Фарқ аз plan
- ↔ T7: Socket.IO бо розигии корбар; суроға `/api/socket` ба ҷойи `/ws`. `/api/live` барои 015 монд.
- ↔ T8: `/api` аз `client/server.mjs` рост ба API меравад, на бо rewrite-и Next.js.
- ↔ T9: `e2e/api.js` аккаунтҳои `prisma/seed.sql`-ро истифода мебарад.
- ↔ T10, T17: тестҳои забон ва офлайн дар `002-login`, `002-shell` ва `002-errors`, на дар файлҳои алоҳида.
- ↔ T13, T14: баъди вуруд ва баромад саҳифа пурра аз нав кушода мешавад, то аз корбари пештара чизе намонад.
- ↔ Тестҳои 001 бо нест шудани канали пештара бардошта шуданд: `direct`, `integration/001-direct`, `signed`, `modules/router` (қисман дар `routes.test.js`). Расонидани зиндаи паём аз 001-AC9 то 009 исбот нест.
- ↔ Тестҳои баъд тағйирёфта: 81abeb1 (4 тести браузер ба саҳифаи нави сабти ном мувофиқ шуд); `auth-rules` ва `002-signup`: нуқтаи нодуруст акнун рамзи `DOTS` дорад, на `INVALID`.
- ↔ Барои T1–T8 дар таърихи git commit-и алоҳидаи тести ноком нест.

## Иҷронашуда
- Нест. Эродҳои ихтиёрии баррасӣ дар `report.md`.

## Санҷиши дастӣ
1. `npm install`, `npm install --prefix client`, `npm run db:local`.
2. Дар ду терминал: `npm run dev:server` ва `npm run dev:client`, баъд http://localhost:3000.
3. Вуруд: `ali` / `sanjish-2026`. Дар «Бештар» забонро иваз кунед ва бароед.
4. «Сохтани аккаунт»: рамз ба Email меояд, бе `SMTP_URL` ба `var/outbox/`.
5. Тестҳо: `npm test`, `npm run build:client`, `npm run test:e2e`.

## Хавфҳо
- `package.json` иваз шуд (Socket.IO): баъди merge ҳарду `npm install` лозим аст.
- Тестҳо танҳо дар Chrome гузаронида шуданд.

## Файлҳо
- Саҳифаҳо: `client/src/app/(guest)`, `client/src/app/(app)`, `client/src/features/{auth,shell}`, `client/src/shared`.
- Сервери веб: `client/server.mjs`.
- API: `server/src/live.js`, `server/src/services/{sessions,signup,login,authRules}.js`, `server/src/controllers/auth.controller.js`.
- Тестҳо: `e2e/`, `server/tests/`.
- Ҳуҷҷатҳо: `specs/{auth,app-shell}.md`, `docs/`, `changes/002-app-shell-auth/`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)
