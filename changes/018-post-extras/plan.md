---
status: draft
change: "018"
spec: changes/018-post-extras/spec.md
created: 2026-12-26
---

# 018 — Нақшаи иҷро

## Decisions

- D1 — Нашри ба нақша гирифта ҳолати нави `SCHEDULED` аст: файлҳо ҳозир коркард мешаванд, нашр дар `publishAt` (UTC). Таймери мавҷудаи 013 (ҳар 5 сония) онро мебардорад. Гузариш `SCHEDULED → PUBLISHED` бо шарти ҳолат аст, пас ду бор шуда наметавонад.
- D2 — Ҳаммуаллиф ҷадвали `PostCollaborator` аст; профил `inProfile` (`services/collab.js`)-ро истифода мебарад. Дар лентаи обуначиёни ҳаммуаллиф пост намеояд: ТЗ танҳо профилро мегӯяд.
- D3 — Садои Reel дар дохили видео аст: `Post.nextAudio` ва `audioQueuedAt` дастури нав, файли нав сохта мешавад ва дар охир якбора иваз мегардад. Дар пости оддӣ садо ҷудо аст, пас дарҳол иваз мешавад; хомӯшии видео — `soundOff`.
- D4 — «Ҳеҷ кас» ҳамон `commentsOff`-и мавҷуда аст, дигар интихобҳо `commentAudience`.
- D5 — `CollectionItem.accountId` акнун иловакунанда аст, на соҳиб. Агар ӯ захираро нест кунад, мавод аз маҷмуа меравад, мисли 006-AC19.

## Contracts

- `POST /api/posts`, `POST /api/reels`: `+ aiLabel, commentAudience, publishAt, collaborators[], media[].alt`.
- `PATCH /api/posts/:id`: `+ aiLabel, commentAudience, alts {mediaId: матн}, audio {id,startMs} | {muted} | {original}, publishAt, collaborators[]`.
- `GET /api/posts/scheduled`, `POST /api/posts/:id/publish`, `PUT|DELETE /api/posts/:id/collaboration`.
- `POST /api/comments`: `+ sticker`. `PATCH /api/stories/:id {aiLabel}`.
- `GET /api/collections/:id/members`, `PUT|DELETE /api/collections/:id/members/:accountId`, `POST /api/collections/:id/accept`.
- Хатоҳо: `COMMENTS_LIMITED` 403; `SCHEDULE_LIMIT`, `COLLAB_UNAVAILABLE`, `COLLECTION_FULL`, `FRIEND_REQUIRED` 409.

## Tasks

- [x] T1 — Migration `20261226150000_post_extras` · AC: ҳама · files: prisma/
- [x] T2 — Ҳаммуаллиф · AC: 018-AC1, 018-AC2, 018-AC3, 018-AC4 · files: server/src/services/collab.js
- [x] T3 — Нашр ба вақти муайян · AC: 018-AC5, 018-AC6, 018-AC7, 018-AC8 · files: server/src/services/publishPlan.js
- [x] T4 — Alt text, нишонаи ИИ, кӣ шарҳ менависад · AC: 018-AC9, 018-AC10, 018-AC11, 018-AC22, 018-AC23 · files: server/src/services/postOptions.js
- [x] T5 — Иваз кардани садо · AC: 018-AC13, 018-AC14, 018-AC15 · files: server/src/media/pipeline.js
- [x] T6 — Стикер дар шарҳ · AC: 018-AC16, 018-AC17 · files: server/src/services/comment.js
- [x] T7 — Collection-и муштарак · AC: 018-AC18, 018-AC19, 018-AC20, 018-AC21 · files: server/src/services/{collection,save}.js
- [x] T8 — Экран: Create, танзимоти пост, бойгонии нақша, Saved · AC: ҳама · files: client/src/features/{posts/options,interactions,reels,stories}/
- [ ] T9 — Migration-ро ба база задан, тестҳоро гузаронидан, дар браузер дидан · AC: ҳама

## Coverage matrix

Тестҳо навишта шудаанд, вале бо фармони Муҳаммадҷон (2026-12-26) ҳанӯз **иҷро нашудаанд**: ягон AC исбот нест.

| AC | Исбот |
|---|---|
| 018-AC1 – AC23 | `server/tests/integration/018-extras.test.js` |
| 018-AC1, AC2, AC5, AC6, AC9 – AC11, AC16, AC18, AC19, AC22 | `e2e/018-extras.spec.js` |

## Log

- 2026-12-26 — created. Муҳаммадҷон гуфт, ки 018–042 сохта шаванд; тасдиқи расмии spec ва plan мондааст.
- 2026-12-26 — T1–T8: код навишта шуд, `typecheck:client` ва `build:client` гузаштанд. Migration ба база зада нашудааст: `.env` пароли нодурусти PostgreSQL дорад.
- Дар `e2e/010-create.spec.js` калиди «Comments are on» ба интихоби «Who can comment» иваз шуд, чунки худи калид дар Create Reel иваз шуд.
