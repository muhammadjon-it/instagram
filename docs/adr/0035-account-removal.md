# ADR-0035 — Hidden and deleted accounts

Status: accepted

## Decision

- `Account.state` is `ACTIVE`, `DEACTIVATED`, `DELETING` (with `deleteAt`, 30 days ahead) or `DELETED`. Only `ACTIVE` is visible to others. The rule lives in `services/accountState.js`; every list of people or posts uses `visibleAccount` from it.
- Hiding deletes nothing but sessions and tickets, so a return is complete.
- The final deletion runs at server start and every hour. It removes files first, then all rows in one transaction, and empties the `Account` row (`deleted_<id>`, no password, no profile). The username and email become free.
- Messages and their files stay. The API gives `sender: { id, deleted: true }` for any account that is not `ACTIVE`.

## Why

`Message.sender` cascades: deleting the row would delete messages from other people's chats. Files go first because after `deleteAt` the account cannot be restored, and a crash in the middle is then finished by the next run; the other order would leave files nobody knows about.

## Consequences

- Every new list (006, 007, 010, 012) must use `visibleAccount`, otherwise a hidden account appears there.
- If the server is off on the day, the deletion happens at the next start. Login, restore and recovery check `deleteAt` themselves.
