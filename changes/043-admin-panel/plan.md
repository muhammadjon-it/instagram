---
status: approved
created: 2026-12-27
---

# 043 — Нақша

Технологияи нав нест.

## Қарорҳо

- **База:** `Account.role` (`USER`, `ADMIN`), ҳолати нави ҳисоб `BANNED`, `Post.hiddenAt` ва `Comment.hiddenAt`, `Report.resolvedAt`, ҷадвали `AdminAction` (журнал).
- **Бастани ҳисоб** дар асоси `visibleAccount` (`state = ACTIVE`): ҳар рӯйхати мавҷуда ҳисоби баста-ро худаш пинҳон мекунад.
- **Пинҳон кардани пост** дар `viewablePosts` (`access.js`) санҷида мешавад, на дар ҳар саҳифа алоҳида.
- **Барқарор шудан:** пинҳон кардан сатрро нест намекунад, танҳо қайд мегузорад.

## Вазифаҳо

- [x] T1 — migration, `schema.prisma`, фармони `npm run admin` · AC2
- [x] T2 — `middleware/admin.js`, `routes/admin.routes.js`, рӯйхат ва як шикоят · AC1, AC3–AC6
- [x] T3 — қарорҳо, журнал, огоҳинома · AC7–AC9, AC12, AC13
- [x] T4 — бастан ва кушодани ҳисоб, паёми вуруд · AC10, AC11
- [x] T5 — омор ва ҷустуҷӯи корбарон · AC14, AC15
- [x] T6 — экранҳо: `client/src/features/admin/`, `app/(app)/admin/` · AC3–AC16
- [x] T7 — тестҳои `[043-ACn]`, скриншотҳо, `specs/admin.md`

## Файлҳои муштарак ва файлҳои Муҳаммадҷон

`prisma/schema.prisma`, `package.json`, `server.js`, `services/{access,comment,login,report}.js`, `features/shell/MoreMenu.tsx`, `shared/i18n/errors.ts`. Пеш аз тағйир ба ӯ гуфтан лозим.

## Log

- 2026-12-27: T1–T7 тайёр.
- Фарқ аз нақша: ба ҷои `Post.hiddenAt` ва `Comment.hiddenAt` ҳолати нави `HIDDEN` гирифта шуд, чунки ҳар рӯйхат аллакай танҳо `PUBLISHED` ё `VISIBLE`-ро мегирад. Ҳолати пештара дар `AdminAction.before` мемонад ва ҳангоми барқарор кардан бармегардад.
- Тести кӯҳнаи `[006-AC44]` (`006-comments.test.js`) меафтад: 400 интизор аст, 403 меояд. Аз рӯйи код сабабаш таҳрири шарҳ аз 026 аст (`{ body }` акнун таҳрири нависанда), на 043. Ислоҳ нашуд.
- Тести AC2 (`npm run admin`) илова шуд.
- 2026-12-27, Ваҳоб гуфт: admin ҳисоби алоҳида ва махфӣ бошад (AC2 нав шуд, AC17 илова шуд). `visibleAccount` ва `isVisible` акнун `role = USER` мехоҳанд, `keepAdminOut` ҳамаи API-и ғайр аз панелро мебандад, layout барои admin танҳо панелро мекашад. Банди «Панели admin» аз More бардошта шуд.
- Тестҳои кӯҳнае, ки пеш аз ин тағйир ҳам меафтоданд: `[005-AC31]`, `[005-AC47]`, `[006-AC22]`, `[006-AC44]`, `[008-AC19]`, `[009-AC23]`, `[013-AC10]`, `[023-AC3]`. Бо коди пештара санҷида шуд, ислоҳ нашуданд.
