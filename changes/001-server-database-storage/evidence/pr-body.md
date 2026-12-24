# 001 — Сервер, база ва анбори файл

## Чӣ ва чаро
Асоси сервер барои ҳамаи вазифаҳои дигар: маълумот дар PostgreSQL, файлҳо дар анбори махфӣ, API ва WebSocket бо санҷиши ҳуқуқ. Инчунин ТЗ 1.0, тақсимоти вазифаҳо ва draft-и spec-и 002.

## Чӣ тавр
- PostgreSQL ва Prisma (ADR-0024), анбори махфӣ (ADR-0025), калиди такрор дар база (ADR-0026), шакли ягонаи хато (ADR-0027).
- `sharp` ва FFmpeg файлҳоро фишурда мекунанд, `ws` паёмҳоро мерасонад.

## Шартҳо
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

## Фарқ аз plan
- ↔ T5, T7: ислоҳҳои амният, файлҳо ва WebSocket низ ба ин ду вазифа дохил шуданд, зеро T3, T4 ва T6 бо вуҷуди қайд AC-ҳоро пурра иҷро намекарданд.
- ↔ T7: 14 файли тест бо db-и сохта нест шуд. Онҳо рафтори бе сессияро месанҷиданд. Ба ҷояшон `server/tests/integration/`.
- ↔ `POST /api/accounts` нест шуд: он бе тасдиқи почта hash-и паролро аз берун мегирифт. Сабти номро 002 месозад.
- ↔ Ҷадвали `Like` дар schema буд, вале migration надошт. `20261224100000_foundation_fixes` илова шуд.
- ↔ Тестҳои `media`, `schema`, `direct`, `api-contract`, `publication`, `storage`, `logger`, `router` барои рафтори нав аз нав навишта шуданд. `queue` ва `idempotency` иваз шуданд, зеро навбат ва калидҳо акнун дар базаанд.
- ↔ Баъди баррасӣ: `Message.mediaId` (migration `20261224150000_message_media`), калиди ҳатмӣ барои сохтан, 403-и якхела барои махфӣ ва мавҷуднабуда.
- ↔ Файл мустақим баъди санҷиши ҳуқуқ дода мешавад, на бо signed URL.

## Иҷронашуда
- Сессияи воқеӣ: онро 002 дар `server/src/auth/authenticate.js` месозад. То он вақт API баста аст.
- `e2e/server-storage.spec.ts` аз plan: 001 экран надорад, ҷойи онро тестҳои HTTP гирифтанд.
- Тарҷумаи `messageKey` ба се забон: дар frontend-и 002.
- `avatarMediaId` дар PATCH-и профил: 003. Voice Message ва корти Post дар Direct: 009.
- Санҷиши `Origin` барои WebSocket ва cookie: 002, бо сессия.
- HTTP Range барои видео ва тартиби файлҳо дар карусел: 010 ва 004.

## Хавфҳо
- Ислоҳҳои баъди баррасии тасдиқӣ (такрори ҳамзамони карусел, давоми навбат) бо тест исбот шудаанд, вале reviewer онҳоро дубора нахондааст.
- Видео ва аудио то 0,25 сония аз ҳад дарозтар қабул мешаванд, зеро контейнер вақти иловагӣ менависад.
- `media/signed.js` истифода намешавад, `MEDIA_SIGNING_SECRET` ҳам.
- Агар нусхаи хурдтар ба даст наояд, асли файл бо EXIF (аз ҷумла ҷой) дода мешавад. Ин талаби R-018 аст.
- FFmpeg-и пакет соли 2018 сохта шудааст. Пеш аз нашри оммавӣ онро нав кардан лозим аст.
- Як тест пештар як бор афтода буд ва дигар такрор нашуд. Норасоии хотираи компютер эҳтимол дорад, вале исбот нашудааст.

## Чӣ тавр санҷидан
1. `npm install`, баъд `npm run prisma:deploy`.
2. `npm test` — 58 тест.
3. `npm run dev:server`, баъд `http://localhost:4000/health`.

## Файлҳо
- `server/src/`: http, auth, media, services, realtime
- `prisma/`: schema ва ду migration
- `server/tests/`, `specs/`, `docs/`, `tz/`, `changes/`

🤖 Generated with [Claude Code](https://claude.com/claude-code)
