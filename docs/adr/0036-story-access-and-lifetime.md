# ADR-0036 — Story access and lifetime

Status: accepted

## Decision

- One file, `server/src/services/storyAccess.js`, decides who sees a Story. Lists, rings, files, likes, answers, Highlights and notifications use its filter.
- The 24 hours are compared with `expiresAt` at the moment of reading. No timer moves a Story to the Archive: a Story whose time is over is the Archive.
- `expiresAt` is set when processing ends, not when the upload starts.
- Close Friends is read at the moment of access. The Story keeps only its audience, not a copy of the list.
- A Story in a Highlight stays readable after 24 hours, but only through the Highlight and its files. Its own link is closed for others.

## Why

A timer would leave Stories open while the server is off. A copied list would keep access for a removed friend. Several copies of the rule would sooner or later differ and leak a Close Friends Story.

## Consequences

- Every new place that shows Stories (010, 013, 015) must use `storyAccess.js`.
- Views, likes and answers are refused after 24 hours with `STORY_ENDED`.
