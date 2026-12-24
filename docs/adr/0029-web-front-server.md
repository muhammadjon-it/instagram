# ADR-0029 — A small Node server in front of Next.js

Status: accepted

Update 2026-12-24: the server sends all of `/api`, WebSocket upgrades included, straight to the API instead of through a Next.js rewrite: a rewrite fixes the API address at build time. The live channel is Socket.IO at `/api/socket` (ADR-0031), so there is no `/ws`. Next.js gets every other path.

## Decision

`client/server.mjs` replaces `next dev` and `next start`. It overwrites `X-Forwarded-For` with the real socket address, hands HTTP to Next.js and pipes `/api` to the API. The API trusts that header only from a loopback peer.

## Why

Login blocking works per username and network address (R-135). Checked on 2026-12-24 with Next.js 16.5.3: rewrites do not send the visitor's address, and they pass on a forged header. Without this server every visitor would look like `127.0.0.1`, and one attacker could lock the owner out. A WebSocket sent through the rewrite got no answer in the same check, while a direct pipe worked.

Alternative: the browser calls the API port directly. This needs CORS with credentials and opens a second public port.
