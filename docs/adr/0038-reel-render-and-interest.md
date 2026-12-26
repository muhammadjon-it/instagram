# ADR-0038 — Reels: one table with posts, server rendering and computed interest

Status: accepted

## Decision

- A Reel is a `Post` with `kind = REEL` (ADR-0033). The migration `20261225050000_reels` moved the rows of the old `Reel` table with the same ID, time, state and pin, compared the counts and dropped the table. If the counts differ, the whole migration is rolled back.
- `Post.inFeed` decides whether the feed and the Posts section of a profile show the row. A post always has `true`; for a Reel it is the author's Share to Feed.
- The author's choices are stored as instructions (`ReelEdit`), and the uploaded file is never changed. The media queue makes one MP4 from them: trim, the two halves of a Remix, sound mix. The cover is a separate WebP (`Media.posterKey`).
- A Remix points to its original with `Post.remixOfId`. `services/access.js` hides it while the original is archived or its account is not Public. `Account.privateSince` tells the hourly job when 24 hours have passed.
- Every start of playback is one `PostView` row. Clearing the history only sets `historyHidden`.
- Interest in a topic is never stored. One SQL query computes it from likes, saves, comments, reposts, follows, `ShareMark`, `PostView`, `PostPreference` and `HiddenPost` when the list is made.

## Why

Two tables would need every like, comment, archive and permission rule twice. Stored instructions make Retry possible without a second upload. A stored score would have to be corrected after every undo; a computed one is correct by itself, and the amount of data in this project is small.

## Consequences

- Every new list of posts must decide about `kind` and `inFeed`, and must take its permissions from `viewablePosts`.
- Deleting a post also deletes its Remixes, so files are collected with `services/postFiles.js` before the rows go.
- For You is made once and kept in server memory for 30 minutes, so that a new view does not move the pages. After a restart it is made again.
