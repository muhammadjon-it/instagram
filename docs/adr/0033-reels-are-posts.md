# ADR-0033 — Likes, comments, saves and reposts belong to `Post`; a Reel will be a kind of post

Status: accepted

## Decision

All tables of 006 (`Comment`, `Save`, `CollectionItem`, `Repost`, `HiddenPost`) and the existing `Like` point only to `Post`. Task 010 adds `Post.kind` (`POST` or `REEL`), moves Reels into `Post` and removes the separate `Reel` table of 001. Stories keep their own table.

## Why

The TZ gives a Reel the same likes, comments, saves, reposts, archive, pinning and hidden counts as a post (R-078–R-082, R-086). A profile counts posts and Reels together and pins up to 3 of both (R-122), and the feed mixes them (R-007). With one table each of these rules is written and tested once.

## Alternatives

- `postId` and `reelId` side by side in every table: every query, unique rule and permission check exists twice, and the feed joins two lists by time.
- One general table `targetType + targetId`: the database cannot check that the target exists or remove its rows when it is deleted. Only `Report` works this way, because a report must survive the deletion of what it is about.

## Consequences

- Nothing changes for Reels in 006. 010 starts with a migration; today the `Reel` table is empty on this computer.
- 003 already pins and lists Reels from the `Reel` table (`profileContent.js`, `Reel.pinnedAt`). 010 moves that code to `Post.kind` too, with Vahob.
- If the user refuses this decision, 006 needs a second column in five tables.
