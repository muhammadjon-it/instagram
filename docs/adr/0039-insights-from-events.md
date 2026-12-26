# ADR-0039 — Business insights are computed from events

Status: accepted

## Decision

- Every fact that insights need is one row with its own time: `PostView` (a shown photo, a started video), `StoryOpen`, `PostShare`, `FollowEvent` (gained or lost), `ProfileView`. Likes, saves, comments and reposts already have a row with a time.
- No total is stored. `services/insights.js` counts the rows with SQL when the page is opened. A period starts at midnight in the owner's time zone.
- `Account.accountType` is the only switch. The `Business` row (category, contact) stays after the way back to Personal, but nothing reads it for other people.
- `FollowEvent` is written in the same transaction as the follow, only by `services/followLog.js`.
- The migration `20261225060000_business_insights` copies the accepted follows and the Story views with their own time. It drops nothing.

## Why

A stored counter has to be corrected after every unlike, deleted post and removed account, and it cannot answer "in the last 7 days". Counting rows is correct by itself, and the amount of data in this project is small.

## Consequences

- Code that accepts or deletes a follow without `followLog.js` makes the follower growth wrong. The test `[011-AC18]` compares the events with the real number of followers.
- Shares, repeated Story openings and unfollows from before 011 have no time, so periods do not show them.
- `PostView` now also holds posts. Watch History and the topic score filter by `kind = REEL`; task 012 decides whether posts count there.
