---
status: draft
change: "001"
---

# 001 — Evidence

Тестҳои `integration/` бо PostgreSQL-и воқеӣ, HTTP, WebSocket, sharp ва FFmpeg кор мекунанд.

## Evidence
| AC | Status | Evidence |
|---|---|---|
| 001-AC1 | ✅ | `integration/001-media.test.js` (бозоғозии сервер), `integration/001-api.test.js` (профил), `schema.test.js`, `migration.test.js` |
| 001-AC2 | ✅ | `integration/001-api.test.js`: майдонҳои махфӣ, маводи Private барои обуначии қабулшуда |
| 001-AC3 | ✅ | `integration/001-api.test.js`, `integration/001-direct.test.js`: бе сессия 401, бегона 403, ID аз body нодида мемонад |
| 001-AC4 | ✅ | `media.test.js` ҳамаи ҳадҳои R-017; `integration/001-media.test.js` мундариҷаи воқеии файл |
| 001-AC5 | ✅ | `integration/001-media.test.js`: акс, MOV, аудио; самт, садо, давомнокӣ |
| 001-AC6 | ✅ | `integration/001-media.test.js`: нокомӣ, Retry, давом баъди бозоғозӣ |
| 001-AC7 | ✅ | `integration/001-api.test.js`: 8 дархости ҳамзамон бо калид ва бе калид |
| 001-AC8 | ✅ | `publication.test.js`, `integration/001-media.test.js`: PROCESSING, PUBLISHED, FAILED |
| 001-AC9 | ✅ | `integration/001-direct.test.js`: қатъи пайваст ва фиристодани такрорӣ |
| 001-AC10 | ✅ | `integration/001-api.test.js` база дастнорас, `integration/001-media.test.js` файл дастнорас, `logger.test.js` |
| 001-AC11 | ✅ | `integration/001-api.test.js`, `api-contract.test.js`, `integration/001-direct.test.js` |

## Checks
- [x] typecheck
- [x] lint
- [x] tests (47 passed)
- [x] migration дар базаи `instagram`, `/health` 200, route-ҳои дигар бе сессия 401
- [ ] review (gate 4, `/aw:verify 001`)

## Not done
- Сессияи воқеӣ: онро 002 дар `server/src/auth/authenticate.js` месозад. То он вақт API баста аст.
- `e2e/server-storage.spec.ts` аз plan: 001 экран надорад, ҷойи онро тестҳои HTTP гирифтанд.
- Тарҷумаи `messageKey` ба се забон: дар frontend-и 002.
- HTTP Range барои видео ва тартиби файлҳо дар карусел: 010 ва 004.

## Unsure about
- Агар нусхаи хурдтар ба даст наояд, асли файл бо EXIF (аз ҷумла ҷой) дода мешавад. Ин талаби R-018 аст.
- FFmpeg-и пакет соли 2018 сохта шудааст. Пеш аз нашри оммавӣ онро нав кардан лозим аст.
- Як тест пештар як бор афтода буд ва дигар такрор нашуд. Норасоии хотираи компютер эҳтимол дорад, вале исбот нашудааст.
