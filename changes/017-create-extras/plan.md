---
status: approved
change: "017"
spec: changes/017-create-extras/spec.md
created: 2026-12-26
---

# 017 — Plan

## Approach

Three parts in the order of the spec, each usable on its own: (1) cover, drafts, topics, people tags, place; (2) music and stickers; (3) translation and the verified mark. Server first, then the screens, inside the existing Create dialog, Story composer, post card and search page. No new package: FFmpeg already cuts frames, and MyMemory is called with the built-in `fetch`. Every task starts with a red test named `[017-ACn]`.

## Decisions

- D1 — A Create draft is its own record (`Draft`: owner, kind POST or STORY, JSON of the choices) that holds uploaded but not yet processed files. A post is not created until publishing, so no list of posts or stories can leak a draft. Reel drafts of 010 stay as they are. ADR: `docs/adr/0041-create-drafts-and-library.md`.
- D2 — A draft keeps the original file. Crop and filter are stored as choices and applied when publishing, so they can be changed after reopening.
- D3 — A place is plain text on the post (`Post.place`). Suggestions and the place page are read from the posts the viewer may see, so a hidden post never reveals its place.
- D4 — Tagged people are rows `PostPerson` (post, account, file, x, y). A tag gives no right to view. `PostTag` stays the hashtag table.
- D5 — Library tracks are `Audio` rows of the new kind `LIBRARY` without an owner and without `Media`. The files are our own, generated with FFmpeg, kept in `client/public/library/`, and the rows come from `prisma/seed.sql`. ADR 0041.
- D6 — Music of a post or story is not burned into the file: the player plays the track from the chosen second next to the photo or the muted-by-choice video.
- D7 — A sticker is a Story element of the new kind `STICKER` (picture id, x, y, scale). The pictures are our own SVG files.
- D8 — The source language is guessed on our side from the letters of the caption (Tajik letters → `tg`, other Cyrillic → `ru`, Latin → `en`), so nothing leaves the site before the button is pressed. The server sends the caption in pieces within MyMemory's size limit and keeps answers in memory. Tests use a local stub through `TRANSLATE_URL`. ADR 0041.
- D9 — The verified mark is the column `Account.verifiedAt`, set by hand in the database.

## Contracts

- `POST /api/posts` also takes `topics[]`, `place`, `people[] { accountId, mediaId?, x?, y? }`, `audio { id, startMs }`, per video file `cover { atMs } | { mediaId }`, and `draftId`.
- Drafts: `GET /api/drafts`, `POST /api/drafts { kind, data, mediaIds }`, `GET|PUT|DELETE /api/drafts/:id`. Another account gets 403. The 21st draft: 409 `DRAFT_LIMIT`.
- Tags: `DELETE /api/posts/:id/people/me`; `GET /api/profiles/:username/tagged?cursor=`.
- Places: `GET /api/places?q=`, `GET /api/places/posts?name=&cursor=`; `GET /api/search?type=places|audio`.
- Audio: `GET /api/audio?q=` lists the library and the user's own uploads.
- Stories: `POST /api/stories` also takes `audio { id, startMs }` and `STICKER` elements.
- Translation: `POST /api/posts/:id/translation { language }` → `{ text }`; 503 `TRANSLATION_UNAVAILABLE`.
- New codes: 409 `AUDIO_UNAVAILABLE` (exists), 409 `STICKER_UNAVAILABLE`. New notification kind `POST_TAG`.
- `Post` answer gains `place`, `topics`, `people`, `audio`, `canTranslate`; every account summary gains `verified`.

## Files

Create: `prisma/migrations/*_create_extras/`, `prisma/library/`, `server/src/{routes,controllers,services}/{draft,place,translation}*`, `server/src/services/{postPeople,library}.js`, `client/src/features/posts/create/{Details,TagPeople,CoverPicker,MusicPicker,Drafts}*`, `client/src/features/stories/{StickerPicker,MusicChip}.tsx`, `client/public/stickers/`, `e2e/017-*.spec.js`, `server/tests/**/017-*.test.js`, `docs/adr/0041-create-drafts-and-library.md`.
Modify (Vahob's areas, tell Vahob first): `client/src/features/{search,profile,notifications}/`, `server/src/services/{search,profile,notification,accountRemoval,dataExport}.js`. Shared: `prisma/schema.prisma`, `client/src/shared/i18n/`, `server/src/{config.js,routes/index.js}`.

## Tasks

- [x] T1 — Migration for drafts, place, people, library audio, post and story music, sticker kind, verified mark, notification kind · AC: 017-AC4, 017-AC10 · files: prisma/schema.prisma, prisma/migrations/
- [x] T2 — Cover of a post video: frame or own photo, shown in grid and before Play · AC: 017-AC1 · files: server/src/services/post.js, server/src/media/pipeline.js, client/src/features/posts/create/CoverPicker.tsx
- [x] T3 — Draft API with owner-only access, limit 20 and cleanup on delete and account removal · AC: 017-AC3, 017-AC4 · files: server/src/services/draft.js, server/src/routes/draft.routes.js, server/src/services/accountRemoval.js
- [x] T4 — Create and Story composer: Save draft, Discard or Back, list of drafts, restore everything · AC: 017-AC2, 017-AC3 · files: client/src/features/posts/create/, client/src/features/stories/Composer.tsx
- [x] T5 — Place when creating, topics (already done by 012) covered by a test, both returned with the post; place suggestions, place page and Places tab · AC: 017-AC5, 017-AC8, 017-AC9 · files: server/src/services/place.js, server/src/services/post.js, client/src/features/posts/, client/src/features/search/
- [x] T6 — People tags on server: check, notification, Tagged list, removing one's own tag · AC: 017-AC6, 017-AC7 · files: server/src/services/postPeople.js, server/src/services/profile.js, server/src/services/notification.js
- [x] T7 — People tags on screen: tap on photo or list for video, shown on tap, Tagged tab · AC: 017-AC6, 017-AC7 · files: client/src/features/posts/create/TagPeople.tsx, client/src/features/posts/, client/src/features/profile/ProfileTabs.tsx
- [x] T8 — Own library: generated tracks, loader in db:local, search of library and own uploads · AC: 017-AC10, 017-AC11 · files: prisma/library/, server/src/services/library.js, server/src/services/audioAccess.js
- [x] T9 — Music picker for post and story: search, listen, choose the part, check again before publishing · AC: 017-AC11, 017-AC15 · files: client/src/features/posts/create/MusicPicker.tsx, server/src/services/post.js, server/src/services/story.js
- [x] T10 — Track name and sound button on post and story; audio page with all uses; Audio tab · AC: 017-AC12, 017-AC13 · files: client/src/features/posts/PostCard.tsx, client/src/features/stories/, client/src/features/reels/AudioPage.tsx, server/src/services/audio.js
- [x] T11 — Stickers: add, resize, remove, show in the same place; refuse a missing sticker · AC: 017-AC14, 017-AC15 · files: server/src/services/storyElements.js, client/src/features/stories/, client/public/stickers/
- [x] T12 — Translation of a caption with stub in tests, private accounts excluded · AC: 017-AC16, 017-AC17 · files: server/src/services/translation.js, server/src/routes/post.routes.js, client/src/features/posts/Caption.tsx
- [x] T13 — Verified mark in post header, profile and search · AC: 017-AC18 · files: server/src/services/, client/src/shared/ui/, client/src/features/
- [x] T14 — Data export, seed data, specs, technologies, screenshots · AC: 017-AC4 · files: server/src/services/dataExport.js, specs/, docs/TECHNOLOGIES.md, changes/017-create-extras/evidence.md

## Coverage matrix

| AC | Task | Proven by |
|---|---|---|
| 017-AC1 | T2 | tests `[017-AC1]` server and browser |
| 017-AC2 | T4 | browser `[017-AC2]` |
| 017-AC3 | T3, T4 | server and browser `[017-AC3]` |
| 017-AC4 | T1, T3, T14 | server `[017-AC4]` with a second account |
| 017-AC5 | T5 | server and browser `[017-AC5]` |
| 017-AC6 | T6, T7 | server and browser `[017-AC6]` |
| 017-AC7 | T6, T7 | server and browser `[017-AC7]` |
| 017-AC8 | T5 | server and browser `[017-AC8]` |
| 017-AC9 | T5 | server `[017-AC9]` with a private post, browser |
| 017-AC10 | T1, T8 | server `[017-AC10]` |
| 017-AC11 | T8, T9 | server and browser `[017-AC11]` |
| 017-AC12 | T10 | browser `[017-AC12]` |
| 017-AC13 | T10 | server and browser `[017-AC13]` |
| 017-AC14 | T11 | server and browser `[017-AC14]` |
| 017-AC15 | T9, T11 | server and browser `[017-AC15]` |
| 017-AC16 | T12 | server `[017-AC16]` with stub, browser |
| 017-AC17 | T12 | server and browser `[017-AC17]` |
| 017-AC18 | T13 | server and browser `[017-AC18]` |

## Risks

- The browser tests are not all green after the 009–011 merge (PROGRESS.md). Old failures must be separated from new ones before T1.
- An unprocessed draft file must be readable by its owner and by nobody else; check `services/media.js` and any sweep of unused uploads in T3.
- `Audio.ownerId` becomes optional: every reader of `owner` must handle its absence (T1, T8).
- MyMemory's free limit and size limit are to be checked in its documentation before T12.
- Large change across both people's folders: small commits and an early Pull Request.

## Log

- 2026-12-26 — created.
- 2026-12-26 — 012 of Vahob already built the topic picker and saving of topics; the ADR moved to 0041.
- 2026-12-26 — T1: migrations, own library, GET /api/audio.
- 2026-12-26 — T2–T14: интерфейс, тестҳо `[017-ACn]`, ҳуҷҷатҳо; исбот `evidence.md`.
