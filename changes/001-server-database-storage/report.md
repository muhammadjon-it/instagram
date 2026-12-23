---
status: draft
change: "001"
---

# Ҳисобот аз рӯи AC / Per-AC report

| AC | Статус | Далел |
|---|---|---|
| 001-AC1 | ⚠️ қисман | `schema.test.js` ва `services.test.js` моделҳо/service-ро месанҷанд; migration ва DB client илова шудаанд, аммо migration дар PostgreSQL ҳанӯз execute нашудааст. |
| 001-AC2 | ✅ исботшуда | `server/tests/permissions.test.js`: owner ва accepted follower ба media-и private дастрасӣ доранд. |
| 001-AC3 | ✅ исботшуда | `server/tests/permissions.test.js`: stranger ба media ва conversation-и private дастрасӣ надорад. |
| 001-AC4 | ✅ исботшуда | `server/tests/media.test.js`: MIME, ҳаҷм ва duration-и media санҷида мешаванд. |
| 001-AC5 | ❌ иҷро нашуда | optimization queue/worker ҳанӯз сохта нашудааст. |
| 001-AC6 | ❌ иҷро нашуда | private storage adapter ва cleanup/retry ҳанӯз нест. |
| 001-AC7 | ⚠️ қисман | uniqueness, migration ва in-memory idempotency ҳастанд; transaction-и воқеии PostgreSQL ҳанӯз бо DB тасдиқ нашудааст. |
| 001-AC8 | ⚠️ қисман | account/follow/post/message service boundary ҳаст; publication workflow ва integration persistence ҳанӯз нест. |
| 001-AC9 | ⚠️ қисман | message service retry-safe key дорад; REST mutation boundary ва WebSocket Direct ҳанӯз нестанд. |
| 001-AC10 | ⚠️ қисман | health route safe аст; safe logger ва failure-path-и пурра ҳанӯз нест. |
| 001-AC11 | ❌ иҷро нашуда | error-key contract ва API routes ҳанӯз татбиқ нашудаанд. |

## Вазъи task-ҳо

- T1 — қисман: scaffold, config, health route ва error helper ҳастанд; logger-и safe ҳанӯз нест.
- T2 — қисман: schema, migration SQL ва DB client ҳастанд; migration дар PostgreSQL ҳанӯз execute/verify нашудааст.
- T3 — қисман: permission helper ва account/follow/post/message services ҳастанд; story/reel/media/conversation services ва integration ҳанӯз нестанд.
- T4 — қисман: media validation ҳаст; storage, signed reads ва optimization нестанд.
- T5 — қисман: in-memory idempotency ҳаст; DB transaction boundary нест.
- T6 — иҷро нашуда: REST routes ва WebSocket нест.
- T7 — иҷро нашуда: integration/e2e coverage нест.

## Нақшаи идома

Аввал Prisma dependency, migration ва DB client; баъд service-ҳо ва route contract; баъд storage/processing ва WebSocket; дар охир integration/e2e evidence.

## Номуайянӣ

- Prisma migration то пайвастшавӣ ба PostgreSQL иҷро ва тасдиқ нашудааст.
- Ҳоло media танҳо metadata validation аст, binary storage ё transcoding надорад.
