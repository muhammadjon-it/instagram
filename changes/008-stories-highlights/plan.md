---
status: approved
change: "008"
spec: changes/008-stories-highlights/spec.md
created: 2026-12-25
---

# 008 — Plan

## Approach

The server comes first: tables, one access rule for a Story, then creating, viewing, answers, Close Friends, Archive and Highlights. The client follows: the viewer, the bar and rings, the composer, Close Friends, Archive and Highlights. `Story`, its upload kind, its limits (100 MB, 60 seconds) and its processing queue exist since 001 and are extended, not replaced. No new library is needed. Every task starts with a red test named `[008-ACn]`.

## Decisions

- D1 — A Story shows either a file (`mediaId`) or a post (`postId`). When the post is deleted, `postId` becomes empty and the Story stays, with the message that the post is unavailable (AC10).
- D2 — The 24 hours are checked when a Story is read (`expiresAt > now`), not by a timer. It is correct even when the server was off. `expiresAt` is set at the moment of publishing, as `publishReady` already does.
- D3 — One file, `services/storyAccess.js`, decides who sees a Story: published, account rule of `access.js`, Close Friends, then 24 hours or a Highlight. The bar, rings, viewer, file, likes, answers, Highlights and notifications all use it. A second rule elsewhere would leak a Close Friends Story sooner or later.
- D4 — Everything unavailable gives the same 403 as posts do, so the reason cannot be guessed (AC34).
- D5 — Poll, Questions, Slider, Link and mention are rows of one table `StoryElement` with a position. Answers are in `StoryAnswer` with the unique key `(elementId, accountId, slot)`: `slot` is empty for Poll and Slider, so the first answer wins in the database; for Questions it is the `Idempotency-Key`.
- D6 — One row in `StoryView` per person and Story; `likedAt` in the same row is the like. The key refuses doubles.
- D7 — Results, viewers and counts are calculated when read, without blocked and hidden accounts, as in 006.
- D8 — Close Friends is a table read at the moment of access, not copied into the Story. A change works at once for old Stories (AC38).
- D9 — A Highlight without Stories is removed in the same transaction that takes the last Story away. An empty `coverStoryId` means the first Story available to the viewer.
- D10 — The bar is ordered by unseen, then newest, then id, and its cursor holds these three values. The client drops an account that has moved between two pages.
- D11 — The viewer is one component for the bar, profile, post header, direct link, Archive and Highlights. Only the list of Stories and the next step after the last one differ. The time runs in one hook with a set of pause reasons, so a manual pause is not lifted by closing a menu.
- D12 — Pictures keep their whole area on a background; the server does not crop them. The author and the viewer use the same frame component, so both see the same.
- D13 — Positions are shares of the frame (0–1), so they are the same on every screen.
- D14 — Notifications use `services/notify.js` with two new kinds, `STORY_LIKE` and `STORY_MENTION`, and a link to the Story.

ADR: `docs/adr/0036-story-access-and-lifetime.md` (D2, D3, D8).

## Contracts

- `POST /api/stories { mediaId | postId, audience: "ALL" | "CLOSE_FRIENDS", elements }`, Idempotency-Key required → 201. `GET /api/stories/:id`, `DELETE /api/stories/:id`, `POST /api/stories/:id/retry`.
- `GET /api/stories/bar?cursor=` → `{ own, accounts, nextCursor }`. `GET /api/stories/account/:accountId` → active Stories, oldest first. `GET /api/stories/archive?cursor=`. `GET /api/stories/pending`.
- `PUT /api/stories/:id/view`; `PUT`, `DELETE /api/stories/:id/like`; `POST /api/stories/:id/elements/:elementId/answers { choice | value | text }`.
- Author only: `GET /api/stories/:id/viewers?cursor=`, `GET /api/stories/:id/elements/:elementId/answers?cursor=`.
- `Story = { id, author, audience, state, createdAt, expiresAt, media | null, post | null, elements, viewer: { seen, liked }, viewerCount? }`. `viewerCount` is sent only to the author.
- `ring: null | "NEW" | "CLOSE" | "SEEN" | "SEEN_CLOSE"` in the profile, in post authors and in the bar.
- `GET /api/close-friends?q=&cursor=`, `PUT`, `DELETE /api/close-friends/:accountId`.
- `GET /api/highlights?accountId=`, `GET`, `PATCH`, `DELETE /api/highlights/:id`, `POST /api/highlights { name, storyIds, coverStoryId? }`.
- New codes: 409 `CLOSE_FRIENDS_EMPTY`, 409 `STORY_ENDED`, 409 `HIGHLIGHT_FULL`; 400 `VALIDATION_FAILED` with the field.
- Tables: `Story { mediaId?, postId?, audience, publishedAt? }`, `StoryElement`, `StoryAnswer`, `StoryView`, `CloseFriend`, `Highlight`, `HighlightItem`; `Notification.storyId?`.

## Files

Create `server/src/services/{story,storyAccess,storyElements,storyBar,closeFriends,highlight}.js` with their controllers and routes; `client/src/features/stories/*`; the page `stories/[username]/[id]`; `server/tests/integration/008-*.test.js`; `e2e/008-*.spec.js`; one migration; `specs/stories.md`; the ADR.

Shared: `prisma/`, `server/src/routes/index.js`, `client/src/shared/i18n/errors.ts`, `client/src/shared/ui/Avatar.tsx`, `features/shell/CreateMenu.tsx`.

Files of Vahob: `features/profile/{ProfileHeader,ProfileScreen}.tsx`, `features/settings/{sections,messages}.ts`, `features/settings/SettingsSection.tsx`, `features/notifications/{Notifications.tsx,messages.ts}`, `services/{accountRemoval,dataExport,restriction,notification,notify,profile}.js`.

## Tasks

- [x] T1 — Tables, keys, migration, ADR · AC: 008-AC15, 008-AC29, 008-AC31, 008-AC44
- [x] T2 — Access rule for a Story and its file: 24 hours, Private, Block, Close Friends, hidden account, direct link · AC: 008-AC32, 008-AC34, 008-AC35, 008-AC36
- [x] T3 — Create from a file or a post, elements and their limits, audience, retry, delete with files · AC: 008-AC3–AC5, 008-AC7–AC12, 008-AC33
- [x] T4 — Seen, like, viewers, answers and results · AC: 008-AC13–AC17, 008-AC29–AC31, 008-AC46–AC48
- [x] T5 — Close Friends list, Block removes from it · AC: 008-AC37–AC39, 008-AC47
- [x] T6 — Bar, rings, Mute · AC: 008-AC19, 008-AC20, 008-AC22, 008-AC23
- [x] T7 — Archive and Highlights · AC: 008-AC40–AC47
- [x] T8 — Notifications, final deletion of an account, data export · AC: 008-AC49, 008-AC53, 008-AC54
- [x] T9 — Viewer: progress, pause, sound, keyboard, errors, like, answers, link, viewers and results · AC: 008-AC13–AC18, 008-AC24–AC31, 008-AC35, 008-AC36, 008-AC52
- [x] T10 — Bar in Home, rings in the post header and the profile · AC: 008-AC19–AC23
- [x] T11 — Composer: file, frame, elements by mouse, finger and keyboard, audience, progress, retry, "Add to Story" · AC: 008-AC1–AC12
- [x] T12 — Close Friends in Settings · AC: 008-AC7, 008-AC37, 008-AC38
- [x] T13 — Stories in Archive, Highlights in the profile · AC: 008-AC33, 008-AC40–AC45
- [x] T14 — Rollback and offline, 360 and 1440, three languages, light and dark, keyboard, reduced motion · AC: 008-AC50–AC52
- [x] T15 — Two accounts walk the whole path; living specs, evidence, handoff · AC: 008-AC1, 008-AC42

## Coverage

Server rules (AC3, AC4, AC7–AC10, AC12–AC17, AC19, AC20, AC23, AC29–AC49, AC53, AC54) are proven by integration tests `[008-ACn]` in T1–T8. Everything visible (AC1–AC31, AC33, AC35–AC37, AC40–AC46, AC50–AC52, AC54) is proven by browser tests `[008-ACn]` in T9–T15, with screenshots in `evidence/`. T15 fills `evidence.md` with one line for each of the 54 AC.

## Risks

- A leak of a Close Friends Story is the worst possible mistake. T2 therefore has a table test: every request against every kind of viewer.
- T5, T8, T10, T12 and T13 change files of Vahob. They need his yes.
- `GET /api/stories/:id` and `POST /api/stories` exist since 001; the tests of 001 and 005 must stay green.
- Autoplay with sound depends on the browser; AC27 has the fallback.

## Log

- 2026-12-25 — created after the merge of 007.
- 2026-12-25 — approved by Muhammadjon; Vahob agreed to the changes in his files (told by Muhammadjon).
- 2026-12-25 — T1–T8 done: tables, access rule, API, notifications, final deletion and export. 42 server tests. Retry of a failed Story is the existing `POST /api/uploads/:mediaId/retry`, a second route was not needed.
- 2026-12-25 — T9–T15 done: client, living specs, evidence. Found by the tests and fixed: dragging an element stopped after one step because the browser dragged the picture below it. Final check in a clean checkout: 365 server tests, 236 Chrome tests passed, 6 skipped (002 screenshots only); `002-live` failed once on a race in the test itself, was fixed and passed 3 times.
