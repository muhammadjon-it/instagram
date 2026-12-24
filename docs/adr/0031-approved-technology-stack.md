# ADR-0031 — Approved technology stack

Status: accepted

## Decision

`docs/TECHNOLOGIES.md` is the binding list. The user chose on 2026-12-24: TypeScript for the client, JavaScript for the server, Express.js, TanStack Query, Zustand, Zod and shadcn/ui, next to the earlier Next.js, Tailwind CSS, PostgreSQL, Prisma and Nodemailer.

A technology that is not on the list, or a replacement for one that is, needs an explanation to the user first (what, where, why, what happens without it, proof) and an explicit yes.

## Why

The user had named Express.js in `tz/discovery.md`, but 001 was built on `node:http` with a hand-written router, and nobody told the user. The client was also written in JavaScript without asking. Both team members must be able to explain every technology in the project.

## Consequences

Express 5 is the only router. The server is split into `routes`, `controllers`, `middleware` and `services`, as the user asked.

The user rejected `sharp` and `ws`. FFmpeg shrinks photos: it reads the EXIF direction, but it does not convert wide-gamut colour profiles and cannot read animated WebP. The live message channel of 001 was removed; for R-110 the user approved Socket.IO on 2026-12-24. It contains `ws` as its own dependency, and the project does not use `ws` directly.
