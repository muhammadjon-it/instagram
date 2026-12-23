---
status: draft
change: "001"
---

# Ҳисобот аз рӯи AC / Per-AC report

| AC | Статус | Далел |
|---|---|---|
| 001-AC1 | ⚠️ қисман | `server/tests/schema.test.js` моделҳои домениро месанҷад; Prisma migration ва client ҳанӯз нест. |
| 001-AC2 | ✅ исботшуда | `server/tests/permissions.test.js`: owner ва accepted follower ба media-и private дастрасӣ доранд. |
| 001-AC3 | ✅ исботшуда | `server/tests/permissions.test.js`: stranger ба media ва conversation-и private дастрасӣ надорад. |
| 001-AC4 | ✅ исботшуда | `server/tests/media.test.js`: MIME, ҳаҷм ва duration-и media санҷида мешаванд. |
| 001-AC5 | ❌ иҷро нашуда | optimization queue/worker ҳанӯз сохта нашудааст. |
| 001-AC6 | ❌ иҷро нашуда | private storage adapter ва cleanup/retry ҳанӯз нест. |
| 001-AC7 | ⚠️ қисман | uniqueness дар schema ва in-memory idempotency ҳаст; transaction-и PostgreSQL нест. |
| 001-AC8 | ❌ иҷро нашуда | service transition-ҳои publication ва visibility ҳанӯз нестанд. |
| 001-AC9 | ❌ иҷро нашуда | REST mutation boundary ва WebSocket Direct ҳанӯз нестанд. |
| 001-AC10 | ⚠️ қисман | health route safe аст; safe logger ва failure-path-и пурра ҳанӯз нест. |
| 001-AC11 | ❌ иҷро нашуда | error-key contract ва API routes ҳанӯз татбиқ нашудаанд. |

## Вазъи task-ҳо

- T1 — қисман: scaffold, config, health route ва error helper ҳастанд; logger-и safe ҳанӯз нест.
- T2 — қисман: `prisma/schema.prisma` ҳаст; Prisma package, `prisma/migrations/` ва DB client ҳанӯз нестанд.
- T3 — қисман: permission helper ва тест ҳастанд; domain services ҳанӯз нестанд.
- T4 — қисман: media validation ҳаст; storage, signed reads ва optimization нестанд.
- T5 — қисман: in-memory idempotency ҳаст; DB transaction boundary нест.
- T6 — иҷро нашуда: REST routes ва WebSocket нест.
- T7 — иҷро нашуда: integration/e2e coverage нест.

## Нақшаи идома

Аввал Prisma dependency, migration ва DB client; баъд service-ҳо ва route contract; баъд storage/processing ва WebSocket; дар охир integration/e2e evidence.

## Номуайянӣ

- Prisma migration то пайвастшавӣ ба PostgreSQL иҷро ва тасдиқ нашудааст.
- Ҳоло media танҳо metadata validation аст, binary storage ё transcoding надорад.
