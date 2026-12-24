---
status: approved
change: "006"
spec: changes/006-likes-comments-saves/spec.md
created: 2026-12-24
---

# 006 — Plan

## Approach

Starts after 004 is finished and checked, because everything here sits on its post card, post page and access rule. The server comes first: tables whose keys make doubles impossible, then likes, comments, saves, reposts, reports and post settings. The client follows in the order of importance for the exam: like, comments, save, repost, menus, archive. The code of 003 is already merged, so Block, Restrict and Mute are used from the first task, and pinned posts already exist. Only the connection with the profile page is a separate task, because it touches Vahob's files. No new library is needed. Every task starts with a red test named `[006-ACn]`.

## Decisions

- D1 — All interactions point to `Post`; a Reel becomes a kind of post in 010. ADR: `docs/adr/0033-reels-are-posts.md`.
- D2 — Doubles are refused by the database keys, not by code: one like, save, repost, hidden post and comment like per person. Two tabs at the same moment cannot create a second row.
- D3 — Counts are calculated when they are read, not stored. They differ by viewer (waiting comments, blocked accounts, hidden likes), and a stored number would drift. Indexes on `postId` keep it fast at the size of this project.
- D4 — One function adds counts and the viewer's own state to a whole page of posts with a few grouped queries. Without it a feed page of 10 posts would need about 60 queries.
- D5 — A collection item refers to the save itself. When the post leaves All Posts, the database removes it from every collection.
- D6 — A comment needs an `Idempotency-Key`, like a post in 004. The key stays the same while the text waits for a retry, so a lost answer does not create a second comment.
- D7 — Replies have one level. A reply to a reply is stored under the root comment and starts with `@name`.
- D8 — Pinned comments come separately on the first page and are left out of the list, so paging by `(createdAt, id)` never repeats them. The limit of 3 is checked under a lock on the post row.
- D9 — Switching comments off only sets a flag. Nothing is deleted, so everything comes back.
- D10 — The archive uses the existing state `ARCHIVED` and keeps `publishedAt`. A restored post returns to its old place and is not "new" in the feed.
- D11 — Reading and adding ask for access to the post; removing one's own like, comment, save or repost does not.
- D12 — `Report` keeps `kind` and `targetId` without a database link, so it survives deletion, and 009 can use it for messages.
- D13 — A change is shown at once in every place where the post is open (feed, post page, saved, profile grid) through one function. Changes of one post go to the server one after another, so quick clicks end in the last chosen state. On an error the state before the failed click returns.
- D14 — Double tap is recognised by two clicks within 300 ms on a photo. The video keeps its own taps.
- D15 — Block and Restrict are read from `Restriction` of 003 through `services/relations.js`: one filter "not blocked in either direction" for lists and counts, and one question "is this person restricted by the author". Access to a post stays in `access.js`.
- D17 — Pinning of posts is taken from 003: its request, its limit of 3 for posts and Reels together, its error `PIN_LIMIT`. Pinned comments get their own code `COMMENT_PIN_LIMIT`, because the text of `PIN_LIMIT` speaks about posts.
- D18 — The profile grid gets its counts from the same function as the feed (D4). Today it counts likes itself and would show a hidden number.
- D16 — Copy Link uses the browser clipboard. It works only on `localhost` and HTTPS, so elsewhere a field with the selected link is shown.

## Contracts

- `Post` of 004 gains `viewer: { liked, saved, reposted }`, `repostCount`, `commentsOff`, `likesHidden`, `canRepost`. `likeCount` is `null` for others when hidden, `commentCount` is `null` when comments are off.
- Likes: `POST /api/likes { postId }`, `DELETE /api/likes { postId }` (as in 001), `GET /api/likes?postId=&cursor=` → `{ accounts, nextCursor }`.
- Comments: `GET /api/comments?postId=&cursor=` → `{ pinned, comments, nextCursor }`; `GET /api/comments/:id/replies?cursor=`; `POST /api/comments { postId, parentId?, body }` (Idempotency-Key required) → 201; `DELETE /api/comments/:id`; `PUT` and `DELETE /api/comments/:id/like`; `PATCH /api/comments/:id { pinned }` or `{ approved: true }`, post author only.
- `Comment = { id, postId, parentId, author, body, createdAt, pinned, pending?, likeCount, liked, replyCount, canDelete }`. `pending` is sent only to the post author. The restricted person gets no sign of it.
- Saves: `GET /api/saves?collectionId=&cursor=` → `{ items: [{ postId, savedAt, post | null }], nextCursor }`; `POST /api/saves { postId }`; `DELETE /api/saves/:postId`. `null` means unavailable.
- Collections: `GET`, `POST /api/collections { name }`; `PATCH`, `DELETE /api/collections/:id`; `PUT`, `DELETE /api/collections/:id/posts/:postId`.
- Reposts: `POST /api/reposts { postId, note? }`; `DELETE /api/reposts/:postId`; `GET /api/reposts?accountId=&cursor=` → `{ reposts: [{ note, createdAt, post }], nextCursor }`. For the profile tab of 003.
- `POST /api/reports { kind: "POST" | "COMMENT", targetId, reason }`, reasons `SPAM`, `NUDITY`, `HATE`, `VIOLENCE`, `FALSE_INFO`, `OTHER`. A repeat gives the same answer.
- `PUT`, `DELETE /api/hidden-posts/:postId`. `GET /api/accounts/:id/about` → `{ username, displayName, avatarMediaId, joined: "YYYY-MM" }`.
- `PATCH /api/posts/:id` also takes `likesHidden` and `commentsOff`. `POST /api/posts/:id/archive`, `POST /api/posts/:id/restore`, `GET /api/posts/archived?cursor=`.
- New codes: 403 `COMMENTS_OFF`; 409 `COMMENT_PIN_LIMIT`; 400 `VALIDATION_FAILED` with `body`, `name`, `note`, `reason`. Everything unavailable is the same 403 as in 004.
- Tables: `Comment { id, postId, authorId, parentId?, body, state VISIBLE | PENDING, pinnedAt?, createdAt }`, `CommentLike`, `Save`, `Collection`, `CollectionItem`, `Repost { note? }`, `HiddenPost`, `Report`; `Post { likesHidden, commentsOff }`. `Post.pinnedAt` exists since 003.
- Used from 003 without changes: `PUT` and `DELETE /api/profiles/:id/pins/posts/:postId`, `PATCH /api/profiles/:id/restriction { mutedPosts }`, table `Restriction`, `useFollow`, `useRestrict`, `usePin`, `useProfile`, `ConfirmDialog`, `LoadMore`, `LoadError`, `cursor.js`.
- For 005: like and comment history can be read from `createdAt`. For 007: the services tell whether a row is new, so a repeated request gives no second notification. For 012: `PostMenu` takes more items.

## Files

Create `server/src/{routes,controllers,services}/` files for `comment`, `save`, `collection`, `repost`, `report`, `hiddenPost`, plus `services/{postExtras,relations}.js`; `client/src/features/interactions/*`; pages `saved`, `saved/[id]`, `archive`; `e2e/006-*.spec.js`; one migration; `specs/interactions.md`. Modify `server/src/services/{like,post,feed,publication,account,profileContent}.js`, `client/src/features/posts/{PostCard,PostPage,Feed}.tsx`, `client/src/features/shell/MoreMenu.tsx`, `client/src/shared/i18n/errors.ts`, `server/src/utils/logger.js`.

## Tasks

- [x] T1 — Compare this plan with the finished 004; tables, keys and migration · AC: 006-AC3, 006-AC19, 006-AC22, 006-AC23, 006-AC25 · files: prisma/schema.prisma, prisma/migrations/, server/tests/integration/006-schema.test.js
- [x] T2 — Counts and own state for a page of posts in the feed and the profile grid, likes with access, hidden counts and Block, list of people who liked · AC: 006-AC1, 006-AC3, 006-AC5, 006-AC39, 006-AC42, 006-AC47 · files: server/src/services/postExtras.js, server/src/services/relations.js, server/src/services/like.js, server/src/controllers/like.controller.js, server/src/routes/like.routes.js, server/src/services/post.js, server/src/services/feed.js, server/src/services/profileContent.js, server/tests/integration/006-likes.test.js
- [x] T3 — Comments and replies: write, read by pages, delete, like, Block; texts never reach the logs · AC: 006-AC7, 006-AC8, 006-AC9, 006-AC10, 006-AC12, 006-AC13, 006-AC42, 006-AC47 · files: server/src/services/comment.js, server/src/services/caption.js, server/src/controllers/comment.controller.js, server/src/routes/comment.routes.js, server/src/routes/index.js, server/src/utils/logger.js, server/tests/helpers/env.js, server/tests/integration/006-comments.test.js
- [x] T4 — Pin, comments off and on, waiting comments of a restricted person with approval · AC: 006-AC15, 006-AC16, 006-AC17, 006-AC18, 006-AC44 · files: server/src/services/comment.js, server/src/services/post.js, server/src/controllers/comment.controller.js, server/tests/integration/006-comments.test.js
- [x] T5 — Saves and collections · AC: 006-AC19, 006-AC20, 006-AC21, 006-AC22, 006-AC23, 006-AC24, 006-AC43 · files: server/src/services/save.js, server/src/services/collection.js, server/src/controllers/save.controller.js, server/src/controllers/collection.controller.js, server/src/routes/save.routes.js, server/src/routes/collection.routes.js, server/src/routes/index.js, server/tests/integration/006-saves.test.js
- [x] T6 — Reposts · AC: 006-AC25, 006-AC26, 006-AC27, 006-AC28, 006-AC29, 006-AC47 · files: server/src/services/repost.js, server/src/controllers/repost.controller.js, server/src/routes/repost.routes.js, server/src/routes/index.js, server/tests/integration/006-reposts.test.js
- [x] T7 — Reports, hidden posts in the feed and in the check for new posts, About This Account · AC: 006-AC31, 006-AC32, 006-AC34, 006-AC42 · files: server/src/services/report.js, server/src/services/hiddenPost.js, server/src/services/feed.js, server/src/services/account.js, server/src/controllers/, server/src/routes/, server/tests/integration/006-menu.test.js
- [x] T8 — Archive that also unpins, restore, hidden like count · AC: 006-AC37, 006-AC38, 006-AC39, 006-AC40, 006-AC44 · files: server/src/services/publication.js, server/src/services/post.js, server/src/controllers/post.controller.js, server/src/routes/post.routes.js, server/tests/publication.test.js, server/tests/integration/006-menu.test.js
- [x] T9 — Client base and texts; heart, double tap, rollback, list of people who liked · AC: 006-AC1, 006-AC2, 006-AC3, 006-AC4, 006-AC5, 006-AC14, 006-AC39 · files: client/src/features/interactions/api.ts, client/src/features/interactions/patchPost.ts, client/src/features/interactions/messages.ts, client/src/features/interactions/PostActions.tsx, client/src/features/interactions/DoubleTapLike.tsx, client/src/features/interactions/LikersDialog.tsx, client/src/features/posts/PostCard.tsx, client/src/shared/i18n/errors.ts, e2e/006-likes.spec.js
- [x] T10 — Comments: panel, form, replies, like, delete, all states · AC: 006-AC4, 006-AC6, 006-AC7, 006-AC8, 006-AC9, 006-AC10, 006-AC11, 006-AC12, 006-AC13, 006-AC14 · files: client/src/features/interactions/Comments.tsx, client/src/features/interactions/Comment.tsx, client/src/features/interactions/CommentForm.tsx, client/src/features/posts/PostPage.tsx, client/src/features/posts/PostCard.tsx, e2e/006-comments.spec.js
- [x] T11 — Comment tools of the post author: pin, approve, off and on · AC: 006-AC15, 006-AC16, 006-AC17, 006-AC18 · files: client/src/features/interactions/CommentMenu.tsx, client/src/features/interactions/Comments.tsx, e2e/006-comments.spec.js
- [x] T12 — Save button, collections, Saved pages, "Saved" in More · AC: 006-AC4, 006-AC19, 006-AC20, 006-AC21, 006-AC22, 006-AC23, 006-AC43, 006-AC48 · files: client/src/features/interactions/SaveButton.tsx, client/src/features/interactions/SavedPage.tsx, client/src/features/interactions/CollectionDialog.tsx, client/src/app/(app)/saved/page.tsx, client/src/app/(app)/saved/[id]/page.tsx, client/src/features/shell/MoreMenu.tsx, client/src/features/shell/messages.ts, e2e/006-saves.spec.js
- [x] T13 — Repost button and note · AC: 006-AC4, 006-AC25, 006-AC26, 006-AC27 · files: client/src/features/interactions/RepostButton.tsx, e2e/006-saves.spec.js
- [x] T14 — Menu for other people's posts: report, unfollow, mute, hide with undo, go to post, copy link, about · AC: 006-AC30, 006-AC31, 006-AC32, 006-AC33, 006-AC34, 006-AC35, 006-AC41 · files: client/src/features/interactions/PostMenu.tsx, client/src/features/interactions/ReportDialog.tsx, client/src/features/interactions/AboutDialog.tsx, client/src/features/interactions/copyLink.tsx, client/src/features/posts/Feed.tsx, e2e/006-menu.spec.js
- [x] T15 — Own post menu with pin, Archive page, "Archive" in More · AC: 006-AC36, 006-AC37, 006-AC38, 006-AC39, 006-AC40, 006-AC41, 006-AC48 · files: client/src/features/posts/OwnPostMenu.tsx, client/src/features/interactions/ArchivePage.tsx, client/src/app/(app)/archive/page.tsx, client/src/features/shell/MoreMenu.tsx, e2e/006-menu.spec.js
- [x] T16 — Profile, together with Vahob: a post from the grid opens in the common post view with comments and menu, tabs Saved and Reposts show their content · AC: 006-AC20, 006-AC29, 006-AC40 · files: client/src/features/interactions/PostDialog.tsx, client/src/features/interactions/SavedPage.tsx, client/src/features/interactions/Reposts.tsx, client/src/features/profile/ProfileTabs.tsx, client/src/features/profile/PostViewer.tsx, e2e/003-profile.spec.js, e2e/006-profile.spec.js
- [x] T17 — Widths 360 and 1440 in three languages, keyboard, names and states, offline · AC: 006-AC4, 006-AC45, 006-AC46 · files: e2e/006-layout.spec.js, client/src/features/interactions/
- [x] T18 — Living specs, structure, handoff; two accounts walk the whole path · AC: 006-AC1, 006-AC7 · files: specs/interactions.md, specs/posts.md, specs/feed.md, specs/app-shell.md, specs/server-database-storage.md, docs/STRUCTURE.md, client/src/features/interactions/README.md, PROGRESS.md, e2e/006-path.spec.js

## Coverage matrix

| AC | Task | Proven by |
|---|---|---|
| 006-AC1 | T2, T9, T18 | integration `[006-AC1]` own state in the post; e2e `[006-AC1]` like, reload, unlike |
| 006-AC2 | T9 | e2e `[006-AC2]` two taps show the heart, a second double tap keeps the like |
| 006-AC3 | T1, T2, T9 | integration `[006-AC3]` 8 requests at once give one row; e2e `[006-AC3]` five quick clicks end in the last state |
| 006-AC4 | T9, T10, T12, T13, T17 | e2e `[006-AC4]` server error and offline for each kind of action; texts stay |
| 006-AC5 | T2, T9 | integration `[006-AC5]` pages without repeats; e2e `[006-AC5]` list opens the profile, zero does not open |
| 006-AC6 | T10 | e2e `[006-AC6]` sheet at 360, dialog from the feed and inline on the post page at 1440; order |
| 006-AC7 | T3, T10, T18 | integration `[006-AC7]` text, new lines, count with replies; e2e `[006-AC7]` reload, link, HTML stays text |
| 006-AC8 | T3, T10 | integration `[006-AC8]` empty, invisible characters, 2200 and 2201; e2e `[006-AC8]` limit shown |
| 006-AC9 | T3, T10 | integration `[006-AC9]` same key gives one comment; e2e `[006-AC9]` offline, text stays, retry |
| 006-AC10 | T3, T10 | integration `[006-AC10]` reply to a reply goes under the root, another post's comment refused; e2e `[006-AC10]` |
| 006-AC11 | T10 | e2e `[006-AC11]` closed with the number, open, close |
| 006-AC12 | T3, T10 | integration `[006-AC12]` one like per person; e2e `[006-AC12]` |
| 006-AC13 | T3, T10 | integration `[006-AC13]` comment with 3 replies lowers the count by 4; e2e `[006-AC13]` confirm and failure |
| 006-AC14 | T9, T10 | e2e `[006-AC14]` empty, Skeleton, Retry for comments and people who liked |
| 006-AC15 | T4, T11 | integration `[006-AC15]` three allowed, parallel fourth refused, reply refused; e2e `[006-AC15]` |
| 006-AC16 | T4, T11 | integration `[006-AC16]` list, count and new comment closed for everybody; e2e `[006-AC16]` |
| 006-AC17 | T4, T11 | integration `[006-AC17]` replies, likes and pins return; e2e `[006-AC17]` |
| 006-AC18 | T4, T11 | integration `[006-AC18]` waiting comment and reply for four viewers, counts, approve, delete; e2e `[006-AC18]` |
| 006-AC19 | T1, T5, T12 | integration `[006-AC19]` leaving All Posts empties collections; e2e `[006-AC19]` |
| 006-AC20 | T5, T12, T16 | integration `[006-AC20]` order and pages; e2e `[006-AC20]` empty, Skeleton, Retry; the same list in the profile tab |
| 006-AC21 | T5, T12 | integration `[006-AC21]` 0, 1, 50 and 51 characters; e2e `[006-AC21]` error beside the field |
| 006-AC22 | T1, T5, T12 | integration `[006-AC22]` several collections, no doubles, All Posts keeps it; e2e `[006-AC22]` |
| 006-AC23 | T1, T5, T12 | integration `[006-AC23]` post and save stay; e2e `[006-AC23]` confirm |
| 006-AC24 | T5 | integration `[006-AC24]` stranger and post author get nothing; no save number in any answer |
| 006-AC25 | T1, T6, T13 | integration `[006-AC25]` one per person, note 60 and 61; e2e `[006-AC25]` |
| 006-AC26 | T6, T13 | integration and e2e `[006-AC26]` cancel lowers the count |
| 006-AC27 | T6, T13 | integration `[006-AC27]` refused for an accepted follower; e2e `[006-AC27]` no button |
| 006-AC28 | T6 | integration `[006-AC28]` delete, archive, private, and return |
| 006-AC29 | T6, T16 | integration `[006-AC29]` note, original author, order, private account's list refused; e2e `[006-AC29]` profile tab |
| 006-AC30 | T14 | e2e `[006-AC30]` items in the feed and on the page, with and without follow, Esc |
| 006-AC31 | T7, T14 | integration `[006-AC31]` one row per person, unknown reason refused, author sees nothing; e2e `[006-AC31]` |
| 006-AC32 | T7, T14 | integration `[006-AC32]` hidden only for one person, "new posts" ignores it; e2e `[006-AC32]` undo, reload, direct link |
| 006-AC33 | T14 | e2e `[006-AC33]` posts leave the feed; failure keeps them |
| 006-AC34 | T7, T14 | integration `[006-AC34]` only month and year, no email or birth date; e2e `[006-AC34]` |
| 006-AC35 | T14 | e2e `[006-AC35]` posts leave the feed, follow stays, undo in the profile returns them |
| 006-AC36 | T15 | e2e `[006-AC36]` items of a published own post |
| 006-AC37 | T8, T15 | integration `[006-AC37]` post and files closed for others; e2e `[006-AC37]` page, menu, three states |
| 006-AC38 | T8, T15 | integration `[006-AC38]` old place, likes and comments, not "new"; e2e `[006-AC38]` |
| 006-AC39 | T2, T8, T9, T15 | integration `[006-AC39]` no number in any answer, the profile grid too, list refused; e2e `[006-AC39]` author and another person |
| 006-AC40 | T8, T15, T16 | integration `[006-AC40]` archive unpins and frees a place; e2e `[006-AC40]` pin from the menu, first in the profile, fourth refused |
| 006-AC41 | T14, T15 | e2e `[006-AC41]` clipboard, and the field when it is refused |
| 006-AC42 | T2, T3, T7 | integration `[006-AC42]` table of every request without access; removing one's own works |
| 006-AC43 | T5, T12 | integration `[006-AC43]` lost, returned and deleted post; e2e `[006-AC43]` message and removal |
| 006-AC44 | T4, T8 | integration `[006-AC44]` stranger's requests refused, rows unchanged |
| 006-AC45 | T17 | e2e `[006-AC45]` 360 and 1440, three languages, nothing cut; screenshots |
| 006-AC46 | T17 | e2e `[006-AC46]` whole path by keyboard, `aria-pressed`, focus returns |
| 006-AC47 | T2, T3, T6 | integration `[006-AC47]` actions refused; third person's post hides rows and counts |
| 006-AC48 | T12, T15 | e2e `[006-AC48]` both items at 360 and 1440 |

## Risks

- 004 has no code yet. If its code differs from its plan, T1 corrects this plan first.
- T16 and one step of T2 change files of Vahob (`ProfileTabs.tsx`, `PostViewer.tsx`, `profileContent.js`), and the spec forbids editing his folder. He makes these changes himself or says yes first. `PostViewer` stays for Reels until 010. The step in `profileContent.js` cannot be skipped: without it the profile shows hidden like counts.
- `prisma/`, `client/src/shared/`, `server/src/routes/index.js` and `features/shell/` are shared. Tell Vahob before T1 and T12; he plans More in 005.
- Counting on every read becomes slow with very many rows. For the exam it is enough; stored counts would be a later change behind `postExtras.js`.
- `/archive` will be shared with the Story archive of 008.

## Log

- 2026-12-24 — created.
- 2026-12-24 — aligned with the merged code of 003 (`0af87a0`): D15, D17, D18, contracts, T2–T4, T6, T8, T14–T16. Approved again on 2026-12-24.
- 2026-12-24 — T1, T3–T8 done, 228 server tests pass. T2 is done except the profile grid: `profileContent.js` belongs to Vahob and needs his yes, until then the grid still shows a hidden like count. Added to the contracts: `pendingReplyCount` for the post author, `GET /api/collections?postId=` with `hasPost`, `Post.restoredAt` (a restored post is not "new", 006-AC38) in its own migration.
- 2026-12-24 — T9–T15 done, 35 browser tests in `006-likes`, `006-comments`, `006-saves`, `006-menu`. Different from the plan: `Comment.tsx` is `CommentItem.tsx`; the switch for comments is in the own post menu; `Post` also has `pinned`; a post gets into a collection through a button beside the bookmark. T16 waits for Vahob's yes.
- 2026-12-24 — found on the way: a browser that left before the answer kept the media file open, and Node 26 stopped the whole server. Fixed in `utils/respond.js`, test `respond.test.js`.
- 2026-12-24 — T17 and T18 done: `006-layout` (4 tests), `006-path`, living specs. The keyboard test found that a dialog opened without a trigger lost the focus: fixed for all dialogs in `shared/ui/returnFocus.ts`. Full browser run: 145 passed, 6 skipped, 1 timeout while Chrome opened (passed when repeated). Left: T16 and one step of T2, both need Vahob.
- 2026-12-24 — T2 and T16 done with Vahob's yes (told by Muhammadjon): the profile grid hides the like count and blocked accounts like the post does, Saved and Reposts show their content, Reposts with the author and the note. Tests in `006-likes` (server) and `006-profile`. `RepostGrid` is in `ProfileGrid.tsx`, not in `Reposts.tsx`.
