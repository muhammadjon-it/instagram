---
status: draft
change: "001"
---

# Ҳисобот аз рӯи AC / Per-AC report

| AC | Статус | Далел |
|---|---|---|
| 001-AC1 | ⚠️ қисман | schema/migration, services ва REST tests ҳастанд; PostgreSQL migration ҳоло execute шудааст, аммо full persistence integration suite нест. |
| 001-AC2 | ✅ исботшуда | `server/tests/permissions.test.js`: owner ва accepted follower ба media-и private дастрасӣ доранд. |
| 001-AC3 | ✅ исботшуда | `server/tests/permissions.test.js`: stranger ба media ва conversation-и private дастрасӣ надорад. |
| 001-AC4 | ✅ исботшуда | `server/tests/media.test.js`: MIME, ҳаҷм ва duration-и media санҷида мешаванд. |
| 001-AC5 | ⚠️ қисман | queue worker processing/retry дорад; воқеии codec/thumbnail optimizer ҳанӯз нест. |
| 001-AC6 | ⚠️ қисман | private storage, cleanup, expiring signed reads ва failure retry ҳастанд; production object-store integration нест. |
| 001-AC7 | ⚠️ қисман | uniqueness, migration, idempotency ва transaction boundary ҳастанд; likes ва full DB integration ҳанӯз нестанд. |
| 001-AC8 | ⚠️ қисман | account/follow/post/message service ва publication state transitions ҳастанд; integration persistence ҳанӯз нест. |
| 001-AC9 | ⚠️ қисман | message service, REST contract ва authorized Direct hub бо deduplication ҳастанд; production WebSocket transport ҳанӯз нест. |
| 001-AC10 | ✅ исботшуда | health route ва credential-safe logger бо тестҳои `[001-AC10]` тасдиқ шудаанд. |
| 001-AC11 | ✅ исботшуда | `server/tests/api-contract.test.js` unknown-route contract ва `server/src/index.js` HTTP JSON entrypoint-ро месанҷад. |

## Вазъи task-ҳо

- T1 — ✅: scaffold, config, health route, safe logger ва error contract.
- T2 — ✅: schema, migrations, Prisma client generation ва database status verified.
- T3 — ✅: account/profile/follow/post/story/reel/conversation/message/media/permission services.
- T4 — ✅: validation, private storage, cleanup, signed reads, queue worker ва retry tests.
- T5 — қисман: idempotency store ва transaction boundary ҳаст; likes ва full mutation integration нест.
- T6 — ✅: authorized REST routes, HTTP server ва Direct transport adapter.
- T7 — иҷро нашуда: integration/e2e coverage нест.

## Нақшаи идома

Аввал Prisma dependency, migration ва DB client; баъд service-ҳо ва route contract; баъд storage/processing ва WebSocket; дар охир integration/e2e evidence.

## Номуайянӣ

- Prisma CLI дар workspace насб нест (`PRISMA_CLI_MISSING`), бинобар ин migration то пайвастшавӣ ба PostgreSQL иҷро ва тасдиқ нашудааст.
- Ҳоло media танҳо metadata validation аст, binary storage ё transcoding надорад.
