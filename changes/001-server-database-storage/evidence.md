# Evidence — 001

Command: `npm test`

Result: 17 tests passed, 0 failed.

| AC | Evidence |
|---|---|
| 001-AC1 | `schema.test.js`, `services.test.js`, `api-contract.test.js` |
| 001-AC2 | `permissions.test.js` owner/accepted-follower read path |
| 001-AC3 | `permissions.test.js`, `direct.test.js` stranger denial |
| 001-AC4 | `media.test.js` MIME/size/duration validation |
| 001-AC5 | Not implemented: optimization queue remains open |
| 001-AC6 | `storage.test.js` private put/get/remove; signed reads remain open |
| 001-AC7 | `schema.test.js`, `idempotency.test.js` |
| 001-AC8 | `services.test.js` follow state boundary; publication workflow remains open |
| 001-AC9 | `api-contract.test.js`, `direct.test.js` retry-safe message and authorization |
| 001-AC10 | `health.test.js`; safe logger failure-path remains open |
| 001-AC11 | `api-contract.test.js` stable error contract |

Open gaps are intentionally recorded rather than claimed as complete.
