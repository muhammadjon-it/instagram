---
status: draft
change: "001"
---

# 001 — Evidence

## Evidence
| AC | Status | Evidence |
|---|---|---|
| 001-AC1 | ⚠️ | `schema.test.js`, `migration.test.js`, `services.test.js`, `api-contract.test.js`, `profile-api.test.js`, `profile-read.test.js` |
| 001-AC2 | ✅ | permissions, follow decision and visibility API tests |
| 001-AC3 | ✅ | `permissions.test.js`, `direct.test.js` stranger denial |
| 001-AC4 | ✅ | `media.test.js`, `media-api.test.js` MIME/size/duration validation and intake persistence |
| 001-AC5 | ⚠️ | `queue.test.js` worker success/failure/retry; real codec optimizer remains open |
| 001-AC6 | ⚠️ | `storage.test.js` private put/get/remove; signed reads remain open |
| 001-AC7 | ⚠️ | `schema.test.js`, `idempotency.test.js`, `transaction.test.js`; DB transaction not integration-verified |
| 001-AC8 | ⚠️ | `services.test.js` follow state boundary; publication workflow remains open |
| 001-AC9 | ⚠️ | `api-contract.test.js`, `direct.test.js`, `direct-transport.test.js`; adapter exists, concrete WebSocket server integration remains open |
| 001-AC10 | ✅ | `health.test.js`, `logger.test.js` |
| 001-AC11 | ✅ | `api-contract.test.js` stable error contract |

## Checks
- [x] typecheck
- [x] lint
- [x] tests (`33 passed`, sequential)
- [ ] review (gate 4)

## Not done
- Likes, full integration/e2e coverage, production codec/object-store integration remain open.

## Unsure about
- PostgreSQL migration status is verified as up to date; full persistence integration coverage is still open.
