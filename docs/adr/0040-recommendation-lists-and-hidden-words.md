# ADR-0040 — Recommendation lists in memory, one permission rule, reset by time

Status: accepted

## Decision

- The order of For You, Explore and Reels is computed once, when the first page is asked. The list of ids stays in the memory of the server per account and per list name (`services/rankedLists.js`). The cursor is the list id and the position.
- `services/recommend.js` holds the only rule for what may be recommended (`suggested`): published, public author, not blocked, not muted, not hidden, not refused, not marked "Not interested". The rule is applied when the list is built and again when every page is loaded.
- No score is stored. Scores come from the existing rows (likes, saves, comments, reposts, shares, views, choices). Reset writes the current time to `Account.tasteSince`, and only later rows count.
- The result of Hidden Words is stored in the row: `Comment.hidden` and `Message.flagged`. Changing the words updates the old rows in the same transaction.
- A word is compared as a whole word with `\p{L}\p{N}`, so Tajik and Russian letters work.

## Why

A list that is computed again for every page repeats or loses posts while people like and view. A private post must not appear because one query forgot a condition, so there is one rule and it runs twice. Counting comments with a stored flag keeps the count and the list equal without checking the words on every read.

## Consequences

- After a restart of the server, or with a second server, an old cursor starts a new list. The browser removes repeated posts by id.
- A new list of public posts must use `suggested`. The test `[012-AC40]` checks every kind of forbidden post with every filter.
- A new place that counts comments must use `countedComments` from `relations.js`.
