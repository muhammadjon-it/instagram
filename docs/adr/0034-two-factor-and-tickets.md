# ADR-0034 — Second login step, tickets and backup codes

Status: accepted

## Decision

- Between the password and the second step there is no session. The browser gets a ticket: a random token in the HttpOnly cookie `ig_ticket`, only its SHA-256 in `AuthTicket`, ten minutes, one purpose (`TWO_FACTOR`, `SETUP`, `RESET`, `RESTORE`, `EXPORT`, `DELETE`). `requireAuth` does not know tickets, so a ticket reads nothing.
- An email code uses the ticket token as its HMAC key (`challenges.js`), so a code belongs to one browser and one purpose.
- Authenticator codes follow RFC 6238 (SHA-1, 6 digits, 30 seconds, ±1 step) in our own `totp.js`. The last accepted step is stored and only grows.
- The authenticator key is stored encrypted with AES-256-GCM and the server key `TOTP_KEY`. The account ID is part of the seal.
- Eight backup codes of eight digits are stored only as Argon2id hashes and do not depend on `TOTP_KEY`.
- Wrong second-step codes are counted per account and network address in `LoginThrottle` under `2fa:<id>`, apart from wrong passwords. Only a full login resets them.

## Why

A half-open session would have to be checked in every route; a ticket is refused everywhere by default. A fast hash of eight digits is guessed in seconds. A stored authenticator key has to be read back, so it cannot be hashed.

## Consequences

- If `TOTP_KEY` is lost or changed, authenticator codes stop working and only backup codes remain. Both computers need the same key when they share one database.
- The answer of password recovery is the same for an unknown account, but it comes faster, because no email is sent. Sign-up already tells that an email is taken, so this hides nothing new.
- Security routes do not use `Idempotency-Key`: the saved answer would hold codes in readable form.
