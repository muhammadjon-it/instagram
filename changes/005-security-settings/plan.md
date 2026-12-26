---
status: approved
change: "005"
spec: changes/005-security-settings/spec.md
created: 2026-12-24
---

# 005 — Нақшаи иҷро (Амният ва танзимот)

## Approach

Аввал сервер: ҷадвалҳо, баъд парол, 2FA, вуруд бо қадами дуюм, сессияҳо, чанд ҳисоб ва ҳазфи ҳисоб. Баъд саҳифаҳо. Рамзи Email, ҷадвали манъ, сессия ва Argon2id аз 002 ҳастанд ва аз нав навишта намешаванд. Китобхонаи нав лозим нест: рамзи Authenticator, рамзгузорӣ ва архив бо `node:crypto` ва `node:zlib` сохта мешаванд, QR аз 003 аст. Ҳар вазифа аз тести сурхи `[005-ACn]` сар мешавад.

Кор баъди тасдиқи spec ва plan-и 005 сар мешавад. Қисмҳое, ки 006, 007 ва 009 мехоҳанд, вазифаҳои алоҳидаи охиранд, то дигар корҳо интизор нашаванд.

## Розигӣ лозим аст (пеш аз код)

Ваҳоб бандҳои 1–3-ро 2026-12-24 тасдиқ кард. Банди 4, хабар ба Муҳаммадҷон, мондааст.

Қоидаи `docs/TECHNOLOGIES.md`: чизи нав танҳо баъди «ҳа».

1. **Рамзи Google Authenticator (TOTP) бо коди худамон.**
   - Чист: телефон ва сервер як калиди махфӣ доранд ва ҳар 30 сония аз он ва вақт як рамзи 6-рақама ҳисоб мекунанд.
   - Дар куҷо: `server/src/services/totp.js`, тақрибан 40 сатр.
   - Барои чӣ: R-020 онро талаб мекунад. Агар набошад, танҳо усули Email мемонад.
   - Исбот: стандарти RFC 6238 намунаҳои тайёри ҷавоб дорад, тест бо онҳо муқоиса мекунад.
   - Нарх: ройгон, бе китобхона, бе интернет.
2. **Калиди сервер `TOTP_KEY` дар `.env`.**
   - Чист: калиди дароз, ки бо он калидҳои Authenticator дар база рамзгузорӣ мешаванд (AES-256-GCM).
   - Барои чӣ: сервер калиди Authenticator-ро бояд хонда тавонад, пас ҳеш намешавад. Агар калиди сервер набошад, дузди база рамзҳои ҳамаро сохта метавонад.
   - Кӣ мекунад: ҳар кас дар компютери худ, бо фармоне, ки дар `docs/database-setup.md` навишта мешавад. Ассистент `.env`-ро таҳрир намекунад.
   - Бе он: Email 2FA кор мекунад, банди Authenticator мегӯяд, ки ҳоло дастнорас аст.
3. **Архиви ZIP бо коди худамон.**
   - Чист: файли ягона, ки JSON ва аксу видеоро дар бар мегирад.
   - Дар куҷо: `server/src/utils/zip.js`, бе фишурдан, чунки аксу видео аллакай фишурдаанд.
   - Барои чӣ: Data Download (R-124). Агар набошад, корбар ҳар файлро алоҳида мегирад.
   - Исбот: тест архивро бо барномаи `tar`-и Windows мекушояд ва файлҳоро муқоиса мекунад.
4. **Файлҳои Муҳаммадҷон ва муштарак.** Рӯйхат дар бахши Files аст. Пеш аз T1, T4, T8 ва T11 Ваҳоб ба ӯ хабар медиҳад.

## Decisions

- D1 — Байни парол ва қадами дуюм сессия нест. Ба ҷойи он «чипта» (`AuthTicket`) дода мешавад: токени тасодуфӣ дар cookie-и HttpOnly `ig_ticket`, дар база танҳо ҳеши он, 10 дақиқа, барои як мақсад: `TWO_FACTOR`, `RESET`, `RESTORE`, `SETUP` ё `EXPORT`. Middleware-и `requireAuth` онро намешиносад, пас бо чипта ягон маълумот гирифтан намешавад.
- D2 — Рамзи Email бо `challenges.js`-и 002 меравад, бо мақсадҳои нави `RECOVERY`, `LOGIN` ва `SETUP`. Ҳеши рамз мақсадро дар бар мегирад, барои ҳамин рамзи як амал ба амали дигар намегузарад.
- D3 — Барои ҳисоби вуҷуднадошта ҳамон ҷавоб ва сатри қалбакӣ сохта мешавад, ки рамзаш ба касе намеравад. Ҷавоб почтаро нишон намедиҳад.
- D4 — Ҷадвали `LoginThrottle` барои ҳамаи ҳисобҳои хато истифода мешавад, бо калиди ҷудо: `username` (вуруд, мисли ҳоло), `2fa:<id>`, `recovery:<id>`, `confirm:<id>`. Ҷадвали нав лозим нест. Барқарорсозӣ танҳо калиди вурудро барои ҳамаи суроғаҳо пок мекунад, `2fa` мемонад.
- D5 — Кӯшиш пеш аз санҷиши рамз шумурда мешавад, мисли парол дар 002, то дархостҳои ҳамзамон аз ҳад нагузаранд. Хатои панҷум чиптаро нест мекунад. Танҳо вуруди пурра `2fa`-ро аз сифр сар мекунад.
- D6 — Дар TOTP рақами қадами охирини қабулшуда (`lastStep`) нигоҳ дошта мешавад. Рамз танҳо бо `UPDATE … WHERE lastStep < step` қабул мешавад: такрор ва ду дархости ҳамзамон имкон надоранд.
- D7 — Калиди Authenticator 16 байт (26 аломат) аст. Пайванди QR бо номи дарозтарини корбар (30 аломат) 106 байт мешавад, ки айнан ҳадди `qr.ts` аст. 128 бит ҳадди ақали стандарти RFC 4226 аст.
- D8 — Рамзҳои эҳтиётӣ бо Argon2id ҳеш мешаванд, мисли парол: 8 рақамро аз ҳеши тез ба осонӣ ёфтан мумкин аст. Истифода бо `UPDATE … WHERE usedAt IS NULL`. Онҳо ба `TOTP_KEY` вобаста нестанд, пас агар калид гум шавад, соҳиб бо рамзи эҳтиётӣ медарояд.
- D9 — Усули нав дар чиптаи `SETUP` меистад ва танҳо баъди тасдиқ ба `TwoFactor` мегузарад. То он вақт усули пешина кор мекунад.
- D10 — Чанд ҳисоб: cookie-и `ig_session` ҳисоби ҷорӣ аст, cookie-и нави HttpOnly `ig_accounts` то 4 токени дигарро дорад. Ҳар кадом сессияи оддии база аст, пас бастани он дар Login Activity ин ҷо ҳам кор мекунад. Гузариш саҳифаро пурра аз нав мекушояд ва ба варақаҳои дигар бо `BroadcastChannel` хабар медиҳад, ки онҳо ҳам нав шаванд.
- D11 — Намуди экран дар ҳисоб ва дар cookie `ig_theme` аст. Сервер онро пеш аз кашидани саҳифа ба `<html data-theme>` мегузорад, барои ҳамин дурахш намешавад. System бо CSS `prefers-color-scheme` кор мекунад.
- D12 — Ҳолати ҳисоб: `ACTIVE`, `DEACTIVATED`, `DELETING` (бо `deleteAt`), `DELETED`. Қоидаи «танҳо ACTIVE намоён аст» дар як ҷо, `services/accountState.js`, навишта мешавад ва `access.js`, `restriction.js`, `people.js`, `profile.js`, `media.js` онро истифода мебаранд. Пинҳонкунӣ чизеро нест намекунад, барои ҳамин барқарорсозӣ пурра аст.
- D13 — Ҳазфи ниҳоӣ сатри `Account`-ро нест намекунад, вагарна база паёмҳоро ҳам нест мекард (`onDelete: Cascade`). Сатр холӣ мешавад: ном `deleted_<id>`, почтаи беманӣ, бе парол, бе профил. Ҳамаи маводи ӯ нест мешавад, файлҳои паёмҳо мемонанд.
- D14 — Ҳазф ҳангоми оғози сервер ва ҳар соат санҷида мешавад. Ҳар ҳисоб дар транзаксияи худ ва бо қулф, пас такрор бехатар аст. Файлҳо баъди commit пок мешаванд.
- D15 — Архив бе нигоҳ доштан дар диск мустақим ба браузер меравад. Агар файлҳо аз 2 ГБ зиёд бошанд, он ба якчанд қисм тақсим мешавад.
- D16 — Менюи More дар папкаи Муҳаммадҷон аст. 005 бандҳои худро дар `features/settings/MoreItems.tsx` месозад ва дар `MoreMenu.tsx` танҳо ҳамон як компонент гузошта мешавад. Ҳамин тавр 006 бе conflict бандҳои «Захирашуда» ва «Бойгонӣ»-ро илова мекунад.
- D17 — Интихоби огоҳиномаҳо ва Active Status аз T1 дар база ҳаст, вале дар экран танҳо бо 007 ва 009 мебарояд, то тугмаи беамал набошад.

## Contracts

Ҳамаи хатоҳо бо шакли ҳозира (ADR-0027). Амалҳое, ки `password` доранд, пароли ҷориро месанҷанд.

**Бе сессия** (`/api/auth`):

- `POST /login { username, password, add? }` → 200 `{ account }`, ё 202 `{ next: "TWO_FACTOR", method: "EMAIL" | "TOTP", emailHint?, resendInSeconds? }`, ё 202 `{ next: "RESTORE", deleteAt }`. `add: true` ҳисоби ҷориро дар рӯйхат нигоҳ медорад.
- `POST /two-factor { code }` ё `{ backupCode }` → 200 `{ account }` ё 202 `RESTORE`. `POST /two-factor/resend` → 202 `{ resendInSeconds }`.
- `POST /restore` → 200 `{ account }`.
- `POST /recovery { login }` → 202 `{ resendInSeconds }`; `POST /recovery/resend`; `POST /recovery/verify { code }` → `{ ok }`; `POST /recovery/password { password }` → `{ ok }`.

**Бо сессия:**

- `GET /auth/accounts` → `{ accounts: [{ id, username, avatarMediaId, current, active }] }`; `POST /auth/switch { accountId }`; `POST /auth/logout { all? }` → `{ next: "LOGIN" | "ACCOUNT" }`.
- `GET /api/settings` → `{ theme, timeZone, language, notifications, activeStatus }`; `PATCH /api/settings` бо ҳамон майдонҳо.
- `POST /api/settings/problems { text }` → 201.
- `POST /api/settings/export { password }` → `{ parts }`; `GET /api/settings/export/:part` → ZIP.
- `GET /api/settings/activity/:kind?cursor=` (`likes`, `comments`) → `{ items, nextCursor }` (T18).
- `GET /api/security` → `{ twoFactor: null | { method, backupCodesLeft }, totpAvailable }`.
- `POST /api/security/password { password, newPassword, logoutAll? }`.
- `POST /api/security/two-factor { password, method }` → 202 `{ secret?, uri?, resendInSeconds? }`; `POST /two-factor/confirm { code }` → `{ backupCodes }`; `POST /two-factor/disable { password }`; `POST /two-factor/backup-codes { password }` → `{ backupCodes }`.
- `GET /api/security/sessions` → `{ sessions: [{ id, browser, system, createdAt, lastSeenAt, current }] }`; `DELETE /api/security/sessions/:id`.
- `POST /api/security/deactivate { password }`; `POST /api/security/delete { password }` → 202 `{ deleteAt }` бе тағйир; `POST /api/security/delete/confirm` → `{ deleteAt }`.

**Рамзҳои нави хато:** 401 `TICKET_EXPIRED` (аз парол сар кунед), 403 `PASSWORD_WRONG`, 409 `ACCOUNT_LIMIT`, 503 `TOTP_UNAVAILABLE`. Дигарҳо аз 002: `CODE_INVALID`, `CODE_EXPIRED`, `CODE_ATTEMPTS_EXCEEDED`, `CODE_TOO_SOON`, `TOO_MANY_ATTEMPTS`, `MAIL_UNAVAILABLE`.

**База (як migration, танҳо илова):**

- `Account { state, deleteAt? }`; `Profile { theme, timeZone?, activeStatus, mutedNotifications String[] }`.
- `TwoFactor { accountId @id, method, secret?, lastStep }`; `BackupCode { id, accountId, codeHash, usedAt? }`.
- `AuthTicket { tokenHash @id, accountId?, purpose, payload, expiresAt }`; `ProblemReport { id, accountId?, text, createdAt }`.

**Барои дигарон:**

- 004, 006: барои лента, лайк, шарҳ ва бознашр шарти `visibleAccount` аз `services/accountState.js`; дастрасии як ҳисобро `canViewAccount` худаш медиҳад.
- 007: `Profile.mutedNotifications`. 009: `Profile.activeStatus` ва `deleted: true` ба ҷойи номи фиристанда.

## Files

**Папкаҳои Ваҳоб, файлҳои нав:** `server/src/services/{totp,secretBox,twoFactor,tickets,recovery,security,accountState,accountRemoval,accountList,settings,dataExport,problem}.js`; `server/src/{controllers,routes}/` барои `settings`, `security`, `recovery`; `client/src/features/settings/*`; саҳифаҳои `app/(app)/settings/`, `app/(guest)/password/reset`; `specs/{settings,account-security}.md`; `docs/adr/0034-two-factor-and-tickets.md`, `docs/adr/0035-account-removal.md`; тестҳои `005-*`.

**Папкаҳои Ваҳоб, тағйир:** `services/{profile,people,restriction,follow}.js`, `features/profile/PrivacyDialog.tsx` (мундариҷааш дар Settings низ).

**Муҳаммадҷон ё муштарак, пеш аз тағйир хабар диҳед:**

| Файл | Чӣ иваз мешавад |
|---|---|
| `prisma/schema.prisma`, `prisma/migrations/` | ҷадвалҳои боло |
| `server/src/services/login.js`, `controllers/auth.controller.js`, `routes/auth.routes.js` | қадами дуюм, чанд ҳисоб |
| `server/src/services/{challenges,throttle,sessions}.js` | мақсадҳои нав, калиди ҷудо, рӯйхати сессияҳо |
| `server/src/services/{access,media,account,message}.js` | ҳисоби пинҳон |
| `server/src/{live,config,server}.js`, `routes/index.js`, `utils/{cookies,zip,logger}.js`, `mail/templates.js` | бастани пайвасти сессия, `TOTP_KEY`, ҳазфи ҳарсоата, cookie-ҳо, матни паёмҳо |
| `client/src/features/auth/{LoginForm.tsx,session.ts}` | қадами дуюм, гузариши ҳисобҳо |
| `client/src/features/shell/MoreMenu.tsx` | як сатр: `MoreItems` |
| `client/src/app/layout.tsx`, `globals.css`, `shared/i18n/{dates,errors}.ts` | намуди экран, минтақаи вақт, матни хатоҳо |

## Tasks

- [x] T1 — Муқоисаи нақша бо коди нави `main`; ҷадвалҳо ва migration; ADR-0034 ва ADR-0035 · AC: 005-AC12, 005-AC13, 005-AC25, 005-AC42 · files: prisma/schema.prisma, prisma/migrations/, docs/adr/, server/tests/integration/005-schema.test.js
- [x] T2 — Чипта, рамзи Email бо мақсадҳои нав ва барқарорсозии парол дар API · AC: 005-AC1, 005-AC2, 005-AC3, 005-AC4, 005-AC5, 005-AC6 · files: server/src/services/{tickets,recovery,challenges,throttle}.js, server/src/controllers/recovery.controller.js, server/src/routes/recovery.routes.js, server/src/mail/templates.js, server/src/utils/cookies.js, server/tests/integration/005-recovery.test.js
- [x] T3 — TOTP, рамзгузории калид, рамзҳои эҳтиётӣ; фаъол, иваз ва хомӯш кардани 2FA · AC: 005-AC9, 005-AC10, 005-AC11, 005-AC12, 005-AC13, 005-AC14, 005-AC15, 005-AC16 · files: server/src/services/{totp,secretBox,twoFactor,security}.js, server/src/controllers/security.controller.js, server/src/routes/security.routes.js, server/src/routes/index.js, server/src/config.js, docs/database-setup.md, server/tests/totp.test.js, server/tests/integration/005-two-factor.test.js
- [x] T4 — Вуруд бо қадами дуюм · AC: 005-AC17, 005-AC18, 005-AC19, 005-AC20, 005-AC21, 005-AC22, 005-AC23 · files: server/src/services/{login,twoFactor}.js, server/src/controllers/auth.controller.js, server/src/routes/auth.routes.js, server/tests/integration/005-login.test.js
- [x] T5 — Иваз кардани парол, рӯйхат ва бастани сессияҳо, қатъи пайвасти зинда · AC: 005-AC7, 005-AC8, 005-AC9, 005-AC29, 005-AC30, 005-AC48 · files: server/src/services/{security,sessions}.js, server/src/controllers/security.controller.js, server/src/live.js, server/tests/integration/005-security.test.js
- [x] T6 — API-и танзимот ва Report a Problem · AC: 005-AC25, 005-AC26, 005-AC27, 005-AC36, 005-AC48 · files: server/src/services/{settings,problem}.js, server/src/controllers/settings.controller.js, server/src/routes/settings.routes.js, server/src/utils/logger.js, server/tests/integration/005-settings.test.js
- [x] T7 — Чанд ҳисоб дар як браузер · AC: 005-AC37, 005-AC38, 005-AC39, 005-AC40 · files: server/src/services/accountList.js, server/src/controllers/auth.controller.js, server/src/utils/cookies.js, server/tests/integration/005-accounts.test.js
- [x] T8 — Хомӯш кардан, интизори ҳазф, пинҳон аз дигарон, барқарорсозӣ · AC: 005-AC41, 005-AC42, 005-AC43, 005-AC44 · files: server/src/services/{accountState,security,login,access,restriction,people,profile,media,account,message}.js, server/tests/integration/005-hidden.test.js
- [x] T9 — Ҳазфи ниҳоӣ бо файлҳо, паёмҳо мемонанд · AC: 005-AC45, 005-AC46 · files: server/src/services/{accountRemoval,message}.js, server/src/server.js, server/tests/integration/005-removal.test.js
- [x] T10 — Data Download · AC: 005-AC31 · files: server/src/utils/zip.js, server/src/services/dataExport.js, server/src/controllers/settings.controller.js, server/tests/zip.test.js, server/tests/integration/005-export.test.js
- [x] T11 — Экранҳои «Паролро фаромӯш кардам», қадами дуюм ва барқарорсозии ҳисоб · AC: 005-AC1, 005-AC2, 005-AC3, 005-AC5, 005-AC6, 005-AC17, 005-AC18, 005-AC20, 005-AC22, 005-AC44, 005-AC49 · files: client/src/features/settings/, client/src/features/auth/LoginForm.tsx, client/src/features/auth/session.ts, client/src/app/(guest)/password/reset/page.tsx, client/src/shared/i18n/errors.ts, e2e/005-login.spec.js
- [x] T12 — Асоси Settings: бахшҳо, ҷустуҷӯ, забон, минтақаи вақт, намуди экран, махфият · AC: 005-AC24, 005-AC25, 005-AC26, 005-AC27, 005-AC28, 005-AC49 · files: client/src/features/settings/, client/src/app/(app)/settings/, client/src/app/layout.tsx, client/src/app/globals.css, client/src/shared/i18n/dates.ts, client/src/features/profile/PrivacyDialog.tsx, e2e/005-settings.spec.js
- [x] T13 — Экранҳои амният: парол, 2FA бо QR, рамзҳои эҳтиётӣ, Login Activity · AC: 005-AC7, 005-AC8, 005-AC9, 005-AC10, 005-AC11, 005-AC12, 005-AC13, 005-AC14, 005-AC15, 005-AC16, 005-AC29, 005-AC30 · files: client/src/features/settings/, e2e/005-security.spec.js
- [x] T14 — More, Report a Problem, Switch Accounts, баромадан · AC: 005-AC35, 005-AC36, 005-AC37, 005-AC38, 005-AC39, 005-AC40 · files: client/src/features/settings/MoreItems.tsx, client/src/features/shell/MoreMenu.tsx, client/src/features/auth/session.ts, e2e/005-accounts.spec.js
- [x] T15 — Экранҳои Data Download, Deactivate ва Delete · AC: 005-AC31, 005-AC41, 005-AC43 · files: client/src/features/settings/, e2e/005-account.spec.js
- [x] T16 — 360 ва 1440 пиксел, се забон, Light ва Dark, контраст, клавиатура · AC: 005-AC50, 005-AC51 · files: e2e/005-layout.spec.js, client/src/features/settings/
- [x] T17 — Ҳуҷҷатҳои зинда, evidence, PROGRESS; роҳи пурра бо ду ҳисоб · AC: 005-AC10, 005-AC17, 005-AC20 · files: specs/{settings,account-security,auth,app-shell,profile-follow-privacy}.md, docs/TECHNOLOGIES.md, client/src/features/settings/README.md, PROGRESS.md, e2e/005-path.spec.js
- [x] T18 — Баъди 006 дар `main`: Your Activity, шарҳ ва бознашри ҳисоби пинҳон ё ҳазфшуда · AC: 005-AC34, 005-AC47 · files: server/src/services/{settings,accountRemoval}.js, client/src/features/settings/, server/tests/integration/005-activity.test.js, e2e/005-activity.spec.js
- [x] T19 — Бо 007: навъҳои огоҳинома дар Settings · AC: 005-AC32 · files: client/src/features/settings/, server/tests/integration/005-notifications.test.js, e2e/005-settings.spec.js
- [x] T20 — Бо 009: Active Status дар Settings · AC: 005-AC33 · files: client/src/features/settings/, server/tests/integration/005-active-status.test.js, e2e/005-settings.spec.js

## Coverage matrix

`api` — тест дар `server/tests/integration/`, `unit` — дар `server/tests/`, `e2e` — браузер. AC-и намоён скриншот ҳам дорад.

| AC | Task | Proven by |
|---|---|---|
| 005-AC1 | T2, T11 | api `[005-AC1]` ном ва почта; ҳисоби вуҷуднадошта ҳамон ҷавоб, паём нест; e2e |
| 005-AC2 | T2, T11 | api `[005-AC2]` пароли нав бе рамз рад мешавад; e2e |
| 005-AC3 | T2, T11 | api `[005-AC3]` нодуруст, кӯҳна, такрорӣ, мақсади дигар, браузери дигар, 5 хато, 60 сония; e2e |
| 005-AC4 | T2 | api `[005-AC4]` рамзҳои нав манъро давр намезананд, суроғаи дигар озод аст |
| 005-AC5 | T2, T11 | api `[005-AC5]` пароли кӯҳна ва сессияҳо баста, манъ бардошта, 2FA ва хатоҳояш боқӣ; e2e |
| 005-AC6 | T2, T11 | api `[005-AC6]` сабаб, як бор, 10 дақиқа; e2e |
| 005-AC7 | T5, T13 | api `[005-AC7]` пароли нав кор мекунад, сессияи дигар мемонад; e2e |
| 005-AC8 | T5, T13 | api `[005-AC8]` ду дастгоҳ ва пайвасти зинда қатъ мешаванд; e2e |
| 005-AC9 | T3, T5, T13 | api `[005-AC9]` 5 хато барои ҳар амали паролдор, вуруд манъ намешавад; e2e |
| 005-AC10 | T3, T13, T17 | api `[005-AC10]` Email фаъол; e2e роҳи пурра |
| 005-AC11 | T3, T13 | unit `[005-AC11]` намунаҳои RFC 6238; api; e2e QR ба калид баробар аст |
| 005-AC12 | T1, T3, T13 | api `[005-AC12]` танзими нотамом чизеро иваз намекунад; e2e |
| 005-AC13 | T1, T3, T13 | api `[005-AC13]` 8 рамзи гуногун, дар база танҳо ҳеш; e2e нусха ва файл |
| 005-AC14 | T3, T13 | api `[005-AC14]` калид ва рамзҳо нест мешаванд; e2e |
| 005-AC15 | T3, T13 | api `[005-AC15]` усули пешина то тасдиқ кор мекунад; e2e |
| 005-AC16 | T3, T13 | api `[005-AC16]` рамзҳои пешина рад мешаванд; e2e |
| 005-AC17 | T4, T11, T17 | api `[005-AC17]` бо чипта ҳамаи API 401 медиҳад, 10 дақиқа; e2e |
| 005-AC18 | T4, T11 | api `[005-AC18]` паём, почтаи пинҳон, 60 сония; e2e |
| 005-AC19 | T4 | api `[005-AC19]` ±1 қадам, такрор ва рамзи кӯҳна рад |
| 005-AC20 | T4, T11, T17 | api `[005-AC20]` як бор, 7 боқӣ, ҳисоби бегона рад; e2e |
| 005-AC21 | T4 | api `[005-AC21]` ду дархости ҳамзамон, як сессия |
| 005-AC22 | T4, T11 | api `[005-AC22]` 5 хатои омехта, рамзи дуруст ҳангоми манъ рад; e2e |
| 005-AC23 | T4 | api `[005-AC23]` пароли дуруст ва барқарорсозӣ ҳисобро пок намекунанд |
| 005-AC24 | T12 | e2e `[005-AC24]` ҷустуҷӯ, суроға, бозгашт дар телефон |
| 005-AC25 | T1, T6, T12 | api `[005-AC25]` минтақаи нодуруст рад; e2e сана иваз мешавад |
| 005-AC26 | T6, T12 | e2e `[005-AC26]` се забон, баъди навсозӣ мемонад |
| 005-AC27 | T6, T12 | e2e `[005-AC27]` аввалин HTML намуди дуруст дорад, дастгоҳи дуюм, System |
| 005-AC28 | T12 | e2e `[005-AC28]` Public/Private ва Unblock |
| 005-AC29 | T5, T13 | api `[005-AC29]` танҳо сессияҳои худ, бе токен; e2e |
| 005-AC30 | T5, T13 | api `[005-AC30]` як сессия ва пайвасташ; бегона рад; e2e |
| 005-AC31 | T10, T15 | unit ZIP кушода мешавад; api `[005-AC31]` мундариҷа ва чизҳои мамнӯъ; e2e |
| 005-AC32 | T19 | api `[005-AC32]` навъи хомӯш намеравад; e2e |
| 005-AC33 | T20 | api ва e2e `[005-AC33]` |
| 005-AC34 | T18 | api `[005-AC34]` танҳо худ, маводи дастнорас; e2e |
| 005-AC35 | T14 | e2e `[005-AC35]` компютер ва телефон |
| 005-AC36 | T6, T14 | api `[005-AC36]` ҳад, сабт, матн дар log нест; e2e хато матнро нигоҳ медорад |
| 005-AC37 | T7, T14 | api `[005-AC37]` 2FA, 5 ҳисоб, шашум рад; e2e |
| 005-AC38 | T7, T14 | api `[005-AC38]`; e2e варақаи дуюм низ ҳисобро иваз мекунад |
| 005-AC39 | T7, T14 | api `[005-AC39]` сессияи баста ва ҳисоби бегона рад; e2e |
| 005-AC40 | T7, T14 | api `[005-AC40]` як ва ҳама; e2e |
| 005-AC41 | T8, T15 | api `[005-AC41]` сессияҳо баста, вуруд бармегардонад; e2e |
| 005-AC42 | T1, T8 | api `[005-AC42]` ҷадвали ҳамаи суроғаҳо бо ҳисоби сеюм, файли мустақим, шумораҳо |
| 005-AC43 | T8, T15 | api `[005-AC43]` бе тасдиқи дуюм тағйир нест; e2e сана ва бекоркунӣ |
| 005-AC44 | T8, T11 | api `[005-AC44]` сессия танҳо баъди бекор кардани ҳазф; e2e |
| 005-AC45 | T9 | api `[005-AC45]` рӯзи 29 ва 30, файлҳо, ном озод, сервери хомӯшбуда |
| 005-AC46 | T9 | api `[005-AC46]` паём ва файлаш мемонанд, ном не |
| 005-AC47 | T18 | api `[005-AC47]` пинҳон, бозгашт, ҳазф, шумораҳо |
| 005-AC48 | T5, T6 | api `[005-AC48]` ҷадвали ҳамаи суроғаҳо бе сессия ва бо ҳисоби дигар |
| 005-AC49 | T11, T12 | e2e `[005-AC49]` сервери хато, офлайн, рӯйхати холӣ, матн мемонад |
| 005-AC50 | T16 | e2e `[005-AC50]` 360 ва 1440, се забон, ду намуд, контраст; скриншот |
| 005-AC51 | T16 | e2e `[005-AC51]` роҳи пурра бо клавиатура, номҳо, хатои майдон |

Must NOT: як тести API парол, рамзҳо, калид ва матни шикоятро месозад ва онҳоро дар log, ҷавобҳо ва ҷадвалҳо меҷӯяд.

## Risks

- `login.js`, `LoginForm.tsx` ва `sessions.js` дари ҳамаи барномаанд. Баъди T4 ва T7 ҳамаи тестҳои 002 аз нав мегузаранд.
- Баъди T8 ҳар рӯйхати нави 004, 006, 010 ва 012 бояд `visibleAccount`-ро истифода барад, вагарна ҳисоби пинҳон он ҷо мебарояд. Ба Муҳаммадҷон пеш аз коди 004 ва 006 гуфтан лозим аст.
- Агар `TOTP_KEY` гум ё иваз шавад, Authenticator дигар кор намекунад ва танҳо рамзи эҳтиётӣ мемонад. Дар Neon ҳар ду компютер бояд як калид дошта бошанд.
- Соати нодурусти компютер ё телефон рамзҳои Authenticator-ро рад мекунад. Паёми хато инро мегӯяд.
- Сабти ном аллакай мегӯяд, ки почта банд аст, барои ҳамин мавҷудияти ҳисобро пурра пинҳон кардан намешавад. AC1 танҳо онро дар ин ҷо фош намекунад.
- Агар парол ва почта ҳарду ба дасти бегона афтанд, 2FA бо Email кӯмак намекунад. Authenticator қавитар аст, ва экран инро мегӯяд.
- Тестҳои вақт (10 дақиқа, 30 рӯз) соати сунъии серверро истифода мебаранд, на интизори воқеӣ.
- AC32, AC33, AC34 ва AC47 то 007, 009 ва 006 исбот намешаванд, пас 005 то он вақт пурра баста намешавад.

## Log

- 2026-12-24 — created. Санҷида шуд: пайванди QR бо номи 30-аломата 106 байт аст; Node.js 24 `crc32` ва рӯйхати минтақаҳои вақтро дорад.
- 2026-12-24 — Ваҳоб нақша ва се чизи навро (TOTP, `TOTP_KEY`, ZIP) тасдиқ кард.
- 2026-12-24 — T1–T10 тайёр: сервер пурра. Тестҳо дар `server/tests/integration/005-*.test.js` ва `totp.test.js`. Код пеш аз тест навишта шуд, на баръакс, чунон ки нақша мехост.
- 2026-12-24 — фарқ аз нақша: чиптаи нави `DELETE` барои тасдиқи дуюми ҳазф; `ProblemReport.accountId` ҳатмӣ аст; файлҳо ҳангоми ҳазфи ниҳоӣ пеш аз сатрҳо нест мешаванд (ADR-0035); хатои нави `ACCOUNT_SIGNED_OUT`; лайки ҳисоби пинҳон низ ба шумора дохил намешавад; лентаи 004 (`feed.js`) ҳисоби пинҳонро намегирад.
- 2026-12-24 — T11–T17 тайёр: экранҳо, тестҳои браузер `e2e/005-*.spec.js`, скриншотҳо ва ҳуҷҷатҳо. Экранҳои вуруд дар `features/auth/`-анд, на дар `features/settings/`, чунки формаи вуруд онҳоро истифода мебарад.
- 2026-12-24 — `002-login.spec.js` нав шуд: «Forgot password?» акнун саҳифаи воқеӣ мекушояд. `E2E_SLOT=1|2|…` (`e2e/slot.js`) гурӯҳҳои тестро бо портҳо ва базаи алоҳида ҳамзамон мегардонад.
- 2026-12-24 — T18–T20 мондаанд: 006, 007 ва 009 ҳанӯз нестанд.
- 2026-12-24 — T19 бо 007 тайёр шуд: бахши Notifications дар Settings. T18 ва T20 мондаанд.
- 2026-12-25 — T20 бо 009-T5 тайёр шуд: Active Status дар бахши махфият, тест `[005-AC33]` дар `e2e/009-info.spec.js`.
- 2026-12-26 — T18 тайёр: Your Activity (`services/activity.js`, `ActivitySection.tsx`), ҳазфи ниҳоӣ ва архив маълумоти 006-ро низ дар бар мегиранд. `e2e/005-layout.spec.js` барои ҳар забон тести алоҳида шуд: се забон дар як тест бо бахши нав ба 90 сония намегунҷид. Санҷишҳо ҳамонанд.
