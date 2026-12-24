# ADR-0030 — Password hashes and email codes

Status: proposed

## Decision

- Passwords: Argon2id from `node:crypto` (19 MiB, 2 passes, 1 lane), stored in PHC form with its parameters. Node.js 24.7 or newer is required.
- Email codes: one `EmailChallenge` table for sign-up now, login and recovery in 005. A challenge belongs to one browser through a random HttpOnly cookie. The table stores the hash of that token and `HMAC(token, purpose + code)`.

## Why

- The built-in Argon2id needs no native package to install. One hash took 43 ms here.
- A six-digit code has only a million values, so a plain hash is quickly reversed. The HMAC key is the browser's token, which the database does not hold.
- A code sent for a stranger's form cannot confirm this guest's account (002-AC43).
