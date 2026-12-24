---
status: approved
change: "001"
spec: changes/001-server-database-storage/spec.md
created: 2026-12-23
---

# 001 — Plan

## Approach

Create a small full-stack foundation with a versioned relational schema, a service boundary for authorization and validation, and a storage adapter for media files. Keep database writes idempotent and wrap publication state changes in transactions. Expose consistent error envelopes so the frontend can translate messages without receiving secrets. Add contract-level API tests and storage failure tests before any feature UI consumes these contracts.

## Decisions

- D1 — Use PostgreSQL with Prisma migrations as the source of truth for relational data, because the project already selected PostgreSQL and Prisma and needs durable relations for accounts, follows, media, and messages. Proposed ADR: `docs/adr/0024-postgresql-prisma-source-of-truth.md`.
- D2 — Keep media behind a storage adapter with private object keys and signed, permission-checked reads, because a file URL must never grant access by itself. Proposed ADR: `docs/adr/0025-private-media-storage.md`.
- D3 — Use idempotency keys on mutating requests and database uniqueness constraints, because retries and double clicks must not create duplicate likes, follows, uploads, or messages. Proposed ADR: `docs/adr/0026-idempotent-mutations.md`.
- D4 — Use one API error envelope with stable codes and field errors, because the three-language frontend needs to translate messages while logs stay safe. Proposed ADR: `docs/adr/0027-api-error-envelope.md`.

## Contracts

- `POST /api/uploads/init` and `POST /api/uploads/:id/complete` validate media type, byte size, duration, and idempotency key.
- `GET /api/media/:id` checks the current viewer permission before returning a short-lived media response.
- `GET /api/accounts/:id`, `GET /api/posts/:id`, `GET /api/stories/:id`, `GET /api/reels/:id`, and `GET /api/conversations/:id` return only authorized fields.
- `POST /api/posts`, `POST /api/stories`, `POST /api/reels` use a shared publication-state model with `PROCESSING`, `PUBLISHED`, and `FAILED`.
- WebSocket event `direct.message.created` carries a unique message ID and is safe to retry.
- Error shape `{ code, messageKey, fieldErrors?, requestId }`. `messageKey` is translated by the frontend.

## Files

Create `server/`, `server/src/db/`, `server/src/http/`, `server/src/auth/`, `server/src/media/`, `server/src/realtime/`, `server/tests/`, `prisma/schema.prisma`, `prisma/migrations/`, `.env.example`, and `specs/server-database-storage.md`. Modify `package.json`, `workflow.config.json`, and `.gitignore` only when the implementation requires the corresponding scripts or generated paths.

## Tasks

- [x] T1 — Scaffold the server package, test runner, environment validation, health route, and safe logger · AC: 001-AC10, 001-AC11 · files: package.json, server/src/app.ts, server/src/config.ts, server/src/http/errors.ts, server/tests/health.test.ts
- [x] T2 — Define Prisma schema, indexes, uniqueness constraints, publication states, and initial migration · AC: 001-AC1, 001-AC7, 001-AC8 · files: prisma/schema.prisma, prisma/migrations/, server/src/db/client.ts
- [x] T3 — Implement account, profile, follow, post, story, reel, conversation, message, media and permission services · AC: 001-AC1, 001-AC2, 001-AC3, 001-AC8 · files: server/src/services/, server/src/auth/permissions.ts, server/tests/permissions.test.ts
- [x] T4 — Implement media intake, validation, private storage adapter, signed reads, optimization queue, and failure cleanup · AC: 001-AC4, 001-AC5, 001-AC6, 001-AC10 · files: server/src/media/, server/tests/media.test.ts, .env.example
- [x] T5 — Implement idempotent mutation middleware and transaction boundaries for follows, likes, uploads, publications, and messages · AC: 001-AC7, 001-AC8, 001-AC9 · files: server/src/http/idempotency.ts, server/src/services/, server/tests/idempotency.test.ts
- [x] T6 — Implement authorized REST routes and the Direct WebSocket event with retry-safe message IDs · AC: 001-AC2, 001-AC3, 001-AC9, 001-AC11 · files: server/src/http/routes/, server/src/realtime/, server/tests/api-contract.test.ts
- [x] T7 — Add integration coverage for persistence, authorization, invalid media, failed processing, offline retry, and translated error keys · AC: 001-AC1, 001-AC2, 001-AC3, 001-AC4, 001-AC5, 001-AC6, 001-AC7, 001-AC8, 001-AC9, 001-AC10, 001-AC11 · files: server/tests/001-ac.test.ts, e2e/server-storage.spec.ts

## Coverage matrix

| AC | Task | Proven by |
|---|---|---|
| 001-AC1 | T2, T3, T7 | test `[001-AC1] persists and reloads domain data` |
| 001-AC2 | T3, T6, T7 | test `[001-AC2] returns authorized fields only` |
| 001-AC3 | T3, T6, T7 | test `[001-AC3] denies unauthorized object access` |
| 001-AC4 | T4, T7 | test `[001-AC4] rejects invalid media limits` |
| 001-AC5 | T4, T7 | test `[001-AC5] preserves media metadata after optimization` |
| 001-AC6 | T4, T7 | test `[001-AC6] leaves no published object after processing failure` |
| 001-AC7 | T5, T7 | test `[001-AC7] deduplicates concurrent mutations` |
| 001-AC8 | T2, T3, T5, T7 | test `[001-AC8] enforces publication state transitions` |
| 001-AC9 | T5, T6, T7 | test `[001-AC9] retries a WebSocket message once by ID` |
| 001-AC10 | T1, T4, T7 | test `[001-AC10] fails safely without secret logs` |
| 001-AC11 | T1, T6, T7 | test `[001-AC11] returns stable translated error envelopes` |

## Risks

- Media optimization can consume CPU and disk. Start with a local adapter and explicit limits, then measure before changing infrastructure.
- Concurrent retries can expose race conditions. Keep unique constraints and transaction tests mandatory.
- A WebSocket disconnect can leave a client uncertain about delivery. Use client message IDs and server acknowledgements.
- The project has no existing application code yet. T1 must establish scripts and folders before later tasks run.

## Log

- 2026-12-23 — created.
- 2026-12-24 — T5 and T7 done. They also cover gaps found in T3, T4 and T6 (open routes, leaked hash, missing Like table, real codec, real WebSocket). Details and deviations: report.md.
