# ADR-0028 — Database sessions in an HttpOnly cookie

Status: accepted

## Decision

A session is a random 32-byte token in an `ig_session` cookie (`HttpOnly`, `SameSite=Lax`, `Secure` on https). PostgreSQL stores only its SHA-256. A session ends on logout or one year after the last activity. State-changing requests and WebSocket upgrades with a foreign `Origin` are refused.

## Why

Logout, password recovery (005) and Login Activity (005) must end a session at once, on the server. A JWT stays valid until it expires unless we also keep a list in the database, so it would not save the query. Page scripts cannot read an HttpOnly cookie.
