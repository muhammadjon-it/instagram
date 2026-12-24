---
status: review
change: "001"
---

# 001 — Evidence

Тестҳои `integration/` бо PostgreSQL-и воқеӣ, HTTP, WebSocket, sharp ва FFmpeg кор мекунанд.

## Evidence
| AC | Status | Evidence |
|---|---|---|
| 001-AC1 | ✅ | `integration/001-media.test.js` (бозоғозӣ: пост, файл, чат, обуна), `integration/001-api.test.js` (профил, файли Direct), `schema.test.js`, `migration.test.js` |
| 001-AC2 | ✅ | `integration/001-api.test.js`: майдонҳои махфӣ, маводи Private барои обуначии қабулшуда |
| 001-AC3 | ✅ | `integration/001-api.test.js`, `integration/001-direct.test.js`: бе сессия 401, бегона 403, маводи махфӣ ва мавҷуднабуда якхела ҷавоб медиҳанд |
| 001-AC4 | ✅ | `media.test.js` ҳамаи ҳадҳои R-017; `integration/001-media.test.js` мундариҷаи воқеии файл |
| 001-AC5 | ✅ | `integration/001-media.test.js`: акс, MOV, аудио; самт (аз ҷумла видеои гардондашудаи телефон), садо, давомнокӣ |
| 001-AC6 | ✅ | `integration/001-media.test.js`: нокомӣ, Retry, қатъи база, давом баъди бозоғозӣ |
| 001-AC7 | ✅ | `integration/001-api.test.js`: дархостҳои ҳамзамон; сохтан бе калид рад мешавад |
| 001-AC8 | ✅ | `publication.test.js`, `integration/001-media.test.js`: PROCESSING, PUBLISHED, FAILED, карусел бо такрори ҳамзамон |
| 001-AC9 | ✅ | `integration/001-direct.test.js`: қатъи пайваст ва фиристодани такрорӣ |
| 001-AC10 | ✅ | `integration/001-api.test.js` база дастнорас, `integration/001-media.test.js` файл дастнорас, `logger.test.js` |
| 001-AC11 | ✅ | `integration/001-api.test.js`, `api-contract.test.js`, `integration/001-direct.test.js` |

## Checks
- [x] typecheck (ҳамаи модулҳо import мешаванд)
- [x] lint (танҳо синтаксиси `app.js`; линтери воқеӣ ҳанӯз нест)
- [x] tests (58 passed)
- [x] migration дар базаи `instagram`, санҷиши сервери воқеӣ: `evidence/api-walk.txt`
- [x] review (gate 4): 4 reviewer ва 1 баррасии тасдиқӣ, ҳамаи blocking ислоҳ шуданд

## Not done
- Сессияи воқеӣ: онро 002 дар `server/src/auth/authenticate.js` месозад. То он вақт API баста аст.
- `e2e/server-storage.spec.ts` аз plan: 001 экран надорад, ҷойи онро тестҳои HTTP гирифтанд.
- Тарҷумаи `messageKey` ба се забон: дар frontend-и 002.
- `avatarMediaId` дар PATCH-и профил: 003. Voice Message ва корти Post дар Direct: 009.
- Санҷиши `Origin` барои WebSocket ва cookie: 002, бо сессия.
- HTTP Range барои видео ва тартиби файлҳо дар карусел: 010 ва 004.

## Unsure about
- Ислоҳҳои баъди баррасии тасдиқӣ (такрори ҳамзамони карусел, давоми навбат) бо тест исбот шудаанд, вале reviewer онҳоро дубора нахондааст.
- Видео ва аудио то 0,25 сония аз ҳад дарозтар қабул мешаванд, зеро контейнер вақти иловагӣ менависад.
- `media/signed.js` истифода намешавад, `MEDIA_SIGNING_SECRET` ҳам.
- Агар нусхаи хурдтар ба даст наояд, асли файл бо EXIF (аз ҷумла ҷой) дода мешавад. Ин талаби R-018 аст.
- FFmpeg-и пакет соли 2018 сохта шудааст. Пеш аз нашри оммавӣ онро нав кардан лозим аст.
- Як тест пештар як бор афтода буд ва дигар такрор нашуд. Норасоии хотираи компютер эҳтимол дорад, вале исбот нашудааст.
