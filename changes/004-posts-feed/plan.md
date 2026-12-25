---
status: approved
change: "004"
spec: changes/004-posts-feed/spec.md
created: 2026-12-24
---

# 004 — Plan

## Approach

The server comes first: order, crop and publication time in the database, then edit, delete and retry, then the feed. The client follows in layers: texts and small pure functions, the post card with carousel, the player, the feed, and last the Create dialog, which needs all of them. Files are uploaded with progress one by one, and the post is created only when every file has arrived, so a failed upload never leaves an empty post. No new library is needed: upload progress, crop, carousel and player use what the browser already has. Every task starts with a red test named `[004-ACn]`.

## Decisions

- D1 — A file belongs to one post; order and crop are fixed at publication, and FFmpeg cuts on the server. ADR: `docs/adr/0032-post-files-order-and-crop.md`.
- D2 — The crop is `{ x, y, zoom }`: `zoom` 1–3, `x` and `y` 0–1 are the position inside the free space, like CSS `object-position`. The ratio is one number for the whole post (0.8–1.91). Slides with different ratios are therefore impossible, and the preview and FFmpeg use the same formula.
- D3 — The feed is read by cursor `(publishedAt, id)`, not by page number. New posts cannot shift the pages, so nothing repeats or disappears.
- D4 — "New posts" is a light request every 30 seconds while the page is visible. Socket.IO would need `socket.io-client` in the client, which arrives with 009.
- D5 — The feed never refetches by itself. TanStack Query would reload all pages and move the text under the reader. It resets only on "New posts", on Home or logo pressed on Home, and on page reload.
- D6 — Coming back to the feed restores the post that was on the screen and its offset, kept in a Zustand store. A plain pixel position breaks when a caption was expanded.
- D7 — Create is a dialog inside `AppShell`, opened from a Zustand store. The browser Back button changes the page behind it but does not lose the selected files. `/create/post` opens the same dialog.
- D8 — Upload uses `XMLHttpRequest`, because `fetch` has no upload progress. Two files go at a time. "Already received" from the server counts as success, so Retry sends only what is missing.
- D9 — One idempotency key per publication. If the answer is lost and the user edits the caption before retrying, the server says that these files already belong to a post, and the client opens that post.
- D10 — Only the caption is kept in `sessionStorage`, under the account ID, so it survives a new login in the same tab. It is erased after publishing or discarding.
- D11 — The media route answers `Range` requests with 206. Without it Chrome cannot move along the timeline and Safari does not play video.
- D12 — `requestTimeout` becomes 2 hours in both servers. Node's default of 5 minutes would cut a 500 MB upload at any speed below about 14 Mbit/s. The 60-second limit for headers stays.
- D13 — Characters are counted with the built-in `Intl.Segmenter` in the browser and on the server, with a safety cap of 20,000 code units.
- D14 — Our own player buttons, because the browser's have no Tajik names. One store decides which video plays and remembers sound and manual pauses. Only the current slide and its neighbours load video.
- D15 — Relative time is our own small table for tg, ru and en, as with month names in 002.
- D16 — Files stay on the local disk behind the storage adapter. The user switched Neon off until the end of the project; shared storage is decided then.
- D17 — Deleting removes the rows first and the files after commit. If FFmpeg still holds a file, the pipeline removes it when it finishes.
- D18 — What 003 already has is used, not written again: `useFollow`, `useProfile`, `FollowButton`, `LoadMore`, `LoadError`, `ConfirmDialog` from `features/profile`, `cursor.js` on the server, `e2e/people.js` in the browser tests. The post page reads the follow state from the author's profile, so the button and the profile can never disagree.
- D19 — Block needs no new code: `access.js` checks it for the post, its files and its page, and blocking removes the follow, so the feed loses the posts too. Mute is read from `Restriction.mutedPosts` in the feed query.

## Contracts

- `POST /api/posts` (Idempotency-Key required) `{ caption?, aspect?, media: [{ id, x?, y?, zoom? }] }` → 201 `Post`. Defaults: centre, zoom 1, ratio of the first file limited to 0.8–1.91. Files must be uploaded, own, of kind `post-image` or `post-video`, and not queued or used before.
- `GET /api/posts/:id` → `Post`. `PATCH /api/posts/:id` `{ caption }` → `Post`; any other field → 400. `DELETE /api/posts/:id` → `{ id }`. `POST /api/posts/:id/retry` → 202 `Post`.
- `GET /api/posts/pending` → `{ posts }`: own `PROCESSING` and `FAILED`.
- `GET /api/feed?cursor=` → `{ posts, nextCursor, topCursor }`, 10 posts. `GET /api/feed/new?after=` → `{ hasNew }`.
- `Post = { id, authorId, author: { id, username, displayName, avatarMediaId }, state, caption, aspect, createdAt, publishedAt, media: Media[], likeCount }`.
- `GET /api/media/:id` with `Range` → 206 or 416, always `accept-ranges: bytes`.
- `POST /api/uploads/init`: `durationMs` is optional for video. The server measures it anyway, and a browser cannot read every MOV.
- New codes: 409 `MEDIA_ALREADY_USED` with `postId`; 400 `VALIDATION_FAILED` with `media: MAX`, `caption: TOO_LONG`, `aspect: INVALID`, `cursor: INVALID`. A missing, deleted, unfinished or private post is always the same 403.
- Used from 003 without changes: `POST /api/follows { followingId }`, `DELETE /api/follows/:accountId`, `GET /api/profiles/by-username/:username` with `followStatus`.
- `cursor.js` gets an optional name of the date column, because the feed is ordered by `publishedAt`. Calls of 003 stay as they are.
- Tables: `Media { postId?, position?, cropX?, cropY?, cropZoom? }` with unique `(postId, position)`; `Post { aspect?, publishedAt? }` with index `(authorId, publishedAt, id)`. Old published posts get `publishedAt = createdAt`.
- For 006: `PostCard` has an empty slot for actions. For 008 and 010: `VideoPlayer`, `uploadFile`. For 007: page `/tags/[tag]`.

## Files

Create `server/src/{routes,controllers,services}/` files for `post` and `feed`, `client/src/features/posts/*`, pages `p/[id]` and `tags/[tag]`, `e2e/004-*.spec.js`, one migration, `specs/posts.md`, `specs/feed.md`. Modify `server/src/services/publication.js`, `server/src/media/*`, `server/src/server.js`, `client/server.mjs`, `client/src/features/shell/`, `client/src/shared/i18n/`, and tests of 001 that create posts.

## Tasks

- [x] T1 — Migration, order, ratio, publication time; `POST /api/posts` with `media`, queueing in the same transaction; 001 tests, the profile grid and `e2e/people.js` moved to the new order and body · AC: 004-AC3, 004-AC4, 004-AC6, 004-AC12, 004-AC15 · files: prisma/schema.prisma, prisma/migrations/, server/src/services/publication.js, server/src/services/post.js, server/src/services/caption.js, server/src/controllers/post.controller.js, server/src/routes/post.routes.js, server/src/routes/index.js, server/src/services/profileContent.js, server/tests/helpers/env.js, e2e/people.js, server/tests/integration/001-api.test.js, server/tests/integration/001-media.test.js, server/tests/integration/004-posts.test.js
- [x] T2 — Cut photos and videos with FFmpeg, serve only the cut copy · AC: 004-AC5 · files: server/src/media/crop.js, server/src/media/optimize.js, server/src/media/pipeline.js, server/tests/integration/004-crop.test.js
- [x] T3 — Edit caption, delete with files, own unfinished posts, retry, one answer for unavailable posts · AC: 004-AC10, 004-AC11, 004-AC13, 004-AC14, 004-AC15, 004-AC28 · files: server/src/services/post.js, server/src/controllers/post.controller.js, server/src/routes/post.routes.js, server/src/media/pipeline.js, server/tests/integration/004-posts.test.js
- [x] T4 — `Range` for media, 2-hour upload limit, optional duration at init · AC: 004-AC2, 004-AC9, 004-AC30 · files: server/src/controllers/media.controller.js, server/src/media/storage.js, server/src/media/uploads.js, server/src/server.js, client/server.mjs, server/tests/integration/004-transport.test.js
- [x] T5 — Feed and check for new posts, without muted authors · AC: 004-AC16, 004-AC17, 004-AC18, 004-AC22, 004-AC28 · files: server/src/services/feed.js, server/src/services/cursor.js, server/src/controllers/feed.controller.js, server/src/routes/feed.routes.js, server/src/routes/index.js, server/tests/integration/004-feed.test.js
- [x] T6 — Client base: types, requests, texts in three languages, relative time, caption links, character count · AC: 004-AC6, 004-AC23, 004-AC26 · files: client/src/features/posts/api.ts, client/src/features/posts/caption.ts, client/src/features/posts/messages.ts, client/src/shared/i18n/dates.ts, client/src/shared/i18n/errors.ts, server/tests/posts-client.test.js
- [x] T7 — Post card, carousel, caption with more and less, post page with Skeleton, error and unavailable states, "Not ready yet" page for hashtags; test data for the browser · AC: 004-AC19, 004-AC23, 004-AC25, 004-AC26, 004-AC27, 004-AC28 · files: client/src/features/posts/PostCard.tsx, client/src/features/posts/Carousel.tsx, client/src/features/posts/Caption.tsx, client/src/features/posts/PostPage.tsx, client/src/app/(app)/p/[id]/page.tsx, client/src/app/(app)/tags/[tag]/page.tsx, e2e/people.js, e2e/004-post.spec.js
- [x] T8 — Three-dot menu with Edit and Delete, Follow button of 003 on the post page; profile grid refreshed after edit and delete · AC: 004-AC13, 004-AC14, 004-AC24 · files: client/src/features/posts/OwnPostMenu.tsx, client/src/features/posts/EditCaption.tsx, client/src/features/posts/PostPage.tsx, e2e/004-post.spec.js
- [x] T9 — Video player · AC: 004-AC29, 004-AC30, 004-AC31, 004-AC32 · files: client/src/features/posts/VideoPlayer.tsx, client/src/features/posts/playerStore.ts, client/src/features/posts/Carousel.tsx, e2e/004-player.spec.js
- [x] T10 — Home as the feed: pages, Skeleton, Retry, empty and end messages, "New posts", return to the reading place, session end · AC: 004-AC16, 004-AC17, 004-AC18, 004-AC19, 004-AC20, 004-AC21, 004-AC22, 004-AC36 · files: client/src/features/posts/Feed.tsx, client/src/features/posts/feedStore.ts, client/src/app/(app)/page.tsx, client/src/features/shell/Home.tsx, client/src/features/shell/NavLink.tsx, e2e/002-shell.spec.js, e2e/004-feed.spec.js
- [x] T11 — Create dialog: choose or drop files, limits, order by mouse, touch and keyboard, confirmation on close · AC: 004-AC1, 004-AC2, 004-AC3, 004-AC4, 004-AC7 · files: client/src/features/posts/create/CreateDialog.tsx, client/src/features/posts/create/createStore.ts, client/src/features/posts/create/files.ts, client/src/features/posts/create/Thumbnails.tsx, client/src/features/shell/AppShell.tsx, client/src/features/shell/CreateMenu.tsx, client/src/app/(app)/create/[kind]/page.tsx, e2e/004-create.spec.js
- [x] T12 — Crop step and caption step · AC: 004-AC5, 004-AC6 · files: client/src/features/posts/create/CropStep.tsx, client/src/features/posts/create/crop.ts, client/src/features/posts/create/CaptionStep.tsx, server/tests/posts-client.test.js, e2e/004-create.spec.js
- [x] T13 — Upload with progress, Retry, publishing, processing state, link to the post, caption kept after a new login · AC: 004-AC7, 004-AC8, 004-AC9, 004-AC12, 004-AC36 · files: client/src/shared/api/upload.ts, client/src/shared/api/QueryProvider.tsx, client/src/features/posts/create/usePublish.ts, client/src/features/posts/create/PublishStep.tsx, e2e/004-publish.spec.js
- [x] T14 — Status strip above the feed with Retry and Delete · AC: 004-AC10, 004-AC11 · files: client/src/features/posts/PendingPosts.tsx, client/src/features/posts/Feed.tsx, e2e/004-publish.spec.js
- [x] T15 — Widths 360 and 1440 in three languages, keyboard and names, offline · AC: 004-AC33, 004-AC34, 004-AC35 · files: e2e/004-layout.spec.js, client/src/features/posts/
- [x] T16 — Living specs, structure, handoff; two accounts walk the whole path · AC: 004-AC8, 004-AC16 · files: specs/posts.md, specs/feed.md, specs/server-database-storage.md, specs/app-shell.md, docs/STRUCTURE.md, client/src/features/posts/README.md, PROGRESS.md, e2e/004-path.spec.js

## Coverage matrix

| AC | Task | Proven by |
|---|---|---|
| 004-AC1 | T11 | e2e `[004-AC1]` choose files and drop files; the preview keeps the order |
| 004-AC2 | T4, T11 | integration `[004-AC2]` false type and size refused by the server; e2e `[004-AC2]` bad file named with its limit, good files stay |
| 004-AC3 | T1, T11 | integration `[004-AC3]` 0 and 21 files refused, 20 accepted; e2e `[004-AC3]` 21 chosen, 20 kept |
| 004-AC4 | T1, T11 | integration `[004-AC4]` order differs from upload order; e2e `[004-AC4]` mouse, touch and keyboard, then the published order |
| 004-AC5 | T2, T12 | integration `[004-AC5]` a four-colour photo with EXIF turn and a video keep only the chosen colour; unit `[004-AC5]` preview and server formulas agree; e2e `[004-AC5]` drag and zoom |
| 004-AC6 | T1, T6, T12 | integration and unit `[004-AC6]` 2200 emoji accepted, 2201 refused, new lines kept, empty accepted; e2e `[004-AC6]` counter |
| 004-AC7 | T11, T13 | e2e `[004-AC7]` cancel keeps files, confirm clears, closing during upload makes no post, closing during processing asks nothing |
| 004-AC8 | T13, T16 | e2e `[004-AC8]` percent, processing, published, link opens the post |
| 004-AC9 | T4, T13 | integration `[004-AC9]` repeated sending of one file; e2e `[004-AC9]` second file cut off, no post, Retry sends only it |
| 004-AC10 | T3, T14 | integration `[004-AC10]` only the author gets the list; e2e `[004-AC10]` strip after reload, gone after publication |
| 004-AC11 | T3, T14 | integration `[004-AC11]` retry without upload; e2e `[004-AC11]` Retry and Delete |
| 004-AC12 | T1, T13 | integration `[004-AC12]` same key and parallel requests give one post; e2e `[004-AC12]` double click and lost answer |
| 004-AC13 | T3, T8 | integration `[004-AC13]` caption saved, other fields refused; e2e `[004-AC13]` text stays after a failed save |
| 004-AC14 | T3, T8 | integration `[004-AC14]` post, rows and files are gone; e2e `[004-AC14]` cancel, confirm, failure with Retry |
| 004-AC15 | T1, T3 | integration `[004-AC15]` a stranger cannot edit, delete, retry or use another's file |
| 004-AC16 | T5, T10, T16 | integration `[004-AC16]` third account, pending follow, own post, late video, muted and blocked author; e2e `[004-AC16]` |
| 004-AC17 | T5, T10 | integration and e2e `[004-AC17]` unfollow and reload |
| 004-AC18 | T5, T10 | integration `[004-AC18]` 25 posts, equal times, a new post between pages; e2e `[004-AC18]` end message |
| 004-AC19 | T7, T10 | e2e `[004-AC19]` slow and failed answers on the feed and the post page |
| 004-AC20 | T10 | e2e `[004-AC20]` empty feed, button opens Create |
| 004-AC21 | T10 | e2e `[004-AC21]` back from the profile and from the post |
| 004-AC22 | T5, T10 | integration `[004-AC22]` `hasNew`; e2e `[004-AC22]` button appears, nothing moves until the click |
| 004-AC23 | T6, T7 | unit `[004-AC23]` time in three languages; e2e `[004-AC23]` links and language change |
| 004-AC24 | T8 | e2e `[004-AC24]` Follow, Requested, Following, rollback, no button on own post, private author after unfollow |
| 004-AC25 | T7 | e2e `[004-AC25]` arrows, swipe, keys, dots, counter; one file has none |
| 004-AC26 | T6, T7 | unit `[004-AC26]` splitting into links, HTML stays text; e2e `[004-AC26]` more, less, links |
| 004-AC27 | T7 | e2e `[004-AC27]` direct link |
| 004-AC28 | T3, T5, T7 | integration `[004-AC28]` same 403 for all cases and for Block, media too; e2e `[004-AC28]` one message, author sees the state |
| 004-AC29 | T9 | e2e `[004-AC29]` one plays, muted; stops when scrolled, slid away or hidden |
| 004-AC30 | T4, T9 | integration `[004-AC30]` 206 and 416; e2e `[004-AC30]` play, sound, seek, full screen, repeat, sound kept |
| 004-AC31 | T9 | e2e `[004-AC31]` manual pause survives scrolling |
| 004-AC32 | T9 | e2e `[004-AC32]` failed video, Retry plays it |
| 004-AC33 | T15 | e2e `[004-AC33]` 360 and 1440, three languages, nothing cut; screenshots |
| 004-AC34 | T15 | e2e `[004-AC34]` whole path by keyboard, names of buttons and images |
| 004-AC35 | T15 | e2e `[004-AC35]` offline in Create and in the feed |
| 004-AC36 | T10, T13 | e2e `[004-AC36]` session ended while reading and while uploading; caption kept |

## Risks

- `prisma/`, `client/src/shared/`, `server/src/media/` and `server/src/routes/index.js` are shared. Vahob must be told before T1, T4 and T6; the migration goes to `main` early.
- `/tags/[tag]` belongs to Vahob (007). Here it is only the "Not ready yet" page he will replace.
- T1 changes two files of Vahob, and his tests are red without it: `profileContent.js` sorts slides by upload time (one line: `position`), and `publish` in `e2e/people.js` sends `mediaIds` and `/complete` (a few lines). Needs his yes before T1.
- Until 006 a post opens in two ways: in his `PostViewer` from the profile grid and on `/p/[id]` from the feed. Both show the same post; joining them is in 006.
- Files are processed one after another, so a long video delays the photos of everybody. Acceptable for two people; a second queue is a later step.
- Files of a cancelled upload stay on the disk, visible only to their owner. Cleaning is not in the spec.
- An uncropped photo whose copy is larger is served as the original, with its camera data (possibly the place). This is how 001 follows R-018; needs a decision before publishing the site.
- Some iPhone MOV files (HEVC) cannot be previewed in every browser. They are accepted with a placeholder and cut in the centre.
- Neon object storage later needs changes in the pipeline: FFmpeg reads files from the local disk.
- 002-AC37 (empty Home shows the name and "no posts yet") stays true: the empty feed keeps both and adds the button.

## Log

- 2026-12-24 — created.
- 2026-12-24 — aligned with the merged code of 003 (`0af87a0`): D18, D19, T1, T5, T7, T8, risks. Approved again on 2026-12-24.
- 2026-12-24 — T1 done, 161 server tests and 13 profile browser tests pass. Also changed, not in the task's list: `services/media.js` (file access read the old link) and `openTestDb` (empties the test database before migrations). A used file is reported in `fieldErrors.media.postId`. Vahob agreed to the changes in his two files.
- 2026-12-24 — T6–T16 done. Browser tests are in four files instead of the planned names: `004-create`, `004-post`, `004-keyboard`, `004-gestures`; the walk of two accounts is the first test of `004-create`. `caption.ts` is named `captionText.ts`. Four tests of 002 now wait for the feed, because Home loads it with a request. Details: `evidence.md`.
- 2026-12-24 — the three optional findings of the report are fixed. D13 changed: the safety cap is 100,000 code units, because 2200 of the longest emoji need 33,000. Tests in `004-reading` and `posts-client`.
