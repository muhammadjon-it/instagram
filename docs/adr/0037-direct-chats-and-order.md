# ADR-0037 — Direct chats, folders and message order

Status: accepted

## Decision

- A chat of two people has `Conversation.pairKey`: both account IDs, sorted and joined (`server/src/services/pairKey.js`). It is unique in the database. A group (014) has no key.
- The folder is not stored. It is worked out on reading: restricted sender → Requests; `acceptedAt` set or the reader follows the sender → Chats; otherwise Requests.
- `Message.seq` is the order of messages. Read, delivered and cleared positions of a person are also `seq` values, not times.
- `Message.version` gets a new number from the same counter on every change. After a lost connection the browser asks for everything above the last version it has.
- Unsend empties the row and sets `unsentAt`. The row stays, so an offline browser can also remove the message.

## Why

Two people may start a chat at the same moment, and only the database can stop the second one. A stored folder would have to be repaired after every Follow, Unfollow, Restrict and Accept. Two messages can have the same time, and clocks can jump; numbers cannot.

## Consequences

- PostgreSQL hands out numbers before the commit. Every write to a chat must first lock its `Conversation` row, otherwise a reader could see number 8 before number 7 and miss it.
- Old chats of one pair were merged into the oldest one, and no message was deleted.
- Code that creates a chat of two people, also demo data, must set `pairKey`.
