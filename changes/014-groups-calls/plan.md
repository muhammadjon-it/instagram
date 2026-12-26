---
status: draft
change: "014"
spec: changes/014-groups-calls/spec.md
created: 2026-12-26
---

# 014 — Нақшаи иҷро

## Decisions

- D1 — Гурӯҳ ҳамон `Conversation` бе `pairKey` аст, бо `title`, `avatarMediaId`, `adminId`. Иштирокчӣ `addedById` ва `leftSeq` мегирад: касе, ки баромад, танҳо то ҳамон рақамро мебинад.
- D2 — `readChats` сатри гурӯҳро низ медиҳад: `otherId` холӣ, папка аз `acceptedAt` ва Follow-и илова кунанда. Чати дунафара бе тағйир мемонад.
- D3 — Хизмати нави `group.js`: сохтан, илова, хориҷ, баромадан, ном, акс, гузаштани admin. Ҳама зери `lockChat`, пас ҳадди 10 нафар ҳангоми ду дархости ҳамзамон ҳам риоя мешавад.
- D4 — `Message.event` (JSON) барои сатрҳои хурд ва занг: `{ kind, actorId, targetIds?, durationMs? }`. Онро таҳрир, Reply ё Unsend кардан мумкин нест.
- D5 — Seen-и гурӯҳ аз `seenSeq`-и ҳар иштирокчӣ ҳисоб мешавад.
- D6 — Ҳолати занг дар `Call` (чат, зананда, навъ, ҳолат, вақтҳо). Индекси қисман ягона «як занги фаъол»-ро нигоҳ медорад. Ҳангоми сар шудани сервер зангҳои нотамом баста мешаванд.
- D7 — Signaling бо Socket.IO-и мавҷуда: `call:start`, `call:accept`, `call:reject`, `call:signal`, `call:end`. Сервер ҳар дафъа иштирокчиро месанҷад ва `signal`-ро танҳо ба дастгоҳи қабулкарда мерасонад. 60 сония дар сервер шумурда мешавад.
- D8 — Браузер: `RTCPeerConnection`-и худи Chrome, ҳангоми қатъ `restartIce`. Равзанаи занг дар `AppShell` аст, пас гузаштан ба саҳифаи дигар зангро қатъ намекунад.
- D9 — `ICE_SERVERS` дар `.env` ихтиёрӣ ва аввал холист.

## Contracts

- `POST /api/groups { accountIds, title? }`, `PATCH /api/groups/:id { title?, avatarMediaId? }`, `POST /api/groups/:id/members`, `DELETE /api/groups/:id/members/:accountId`, `POST /api/groups/:id/leave`. Хато: 409 `GROUP_FULL`.
- Чат майдонҳои нав мегирад: `group: { title, avatarMediaId, adminId, members[] } | null`; барои гурӯҳ `other: null`.
- `GET /api/calls/config` → `{ iceServers }`. Ҳодисаҳо: `call:ringing`, `call:accepted`, `call:signal`, `call:ended { reason }`.

## Tasks

- [ ] T1 — Прототипи занг байни ду браузер · AC: 014-AC13 · files: client/src/features/calls/peer.ts
- [x] T2 — Migration: гурӯҳ, `Message.event`, `Call` · AC: 014-AC1 · files: prisma/
- [x] T3 — Хизмати гурӯҳ ва admin · AC: 014-AC1, 014-AC2, 014-AC3, 014-AC4, 014-AC5 · files: server/src/services/{group,chatRows,accountState}.js
- [x] T4 — Паём, папка, Seen, огоҳинома ва хабари зинда барои гурӯҳ · AC: 014-AC6, 014-AC7, 014-AC8, 014-AC9, 014-AC10, 014-AC11 · files: server/src/services/{message,conversation,chatEvents,notify,scheduled}.js, server/src/live.js
- [x] T5 — Гурӯҳ дар экран · AC: 014-AC1, 014-AC2, 014-AC3, 014-AC8, 014-AC9, 014-AC11 · files: client/src/features/direct/
- [x] T6 — Занг дар сервер · AC: 014-AC12, 014-AC14, 014-AC15, 014-AC19 · files: server/src/services/call.js, server/src/live.js
- [x] T7 — Занг дар экран · AC: 014-AC12, 014-AC13, 014-AC16, 014-AC17, 014-AC18, 014-AC19 · files: client/src/features/calls/
- [x] T8 — Нусхаи маълумот, ҳазфи ҳисоб, specs, PROGRESS · AC: 014-AC20 · files: server/src/services/{dataExport,accountRemoval}.js, specs/

## Coverage matrix

Тестҳо бо номи `[014-ACn]` навишта мешаванд, вале бо хоҳиши Муҳаммадҷон (2026-12-26) танҳо баъди гуфтаи ӯ гузаронида мешаванд. То он вақт ягон AC исбот ҳисоб намешавад.

| AC | Task | Исбот |
|---|---|---|
| 014-AC1 – AC7, AC10 | T3, T4 | сервер ва база |
| 014-AC8, AC9, AC11 | T4, T5 | сервер ва се браузер |
| 014-AC12 – AC19 | T1, T6, T7 | сервер бо ду сокет; ду Chrome бо микрофон ва камераи сохта |
| 014-AC20 | T5, T7, T8 | браузер, скриншотҳо |

## Risks

- Коди 009 дар бисёр ҷо `otherId`-ро ҳатмӣ мешуморад: T4 калонтарин хатар аст.
- Занг бо садои воқеиро танҳо одам санҷида метавонад.

## Log

- 2026-12-26 — created.
- 2026-12-26 — Муҳаммадҷон гуфт, ки код навишта шавад («ман рози хастам») ва тестҳо то фармони ӯ иҷро нашаванд. `status` ҳанӯз `draft` аст: тасдиқи расмӣ («утверждаю») лозим.
- 2026-12-26 — T2–T8: код навишта шуд, `typecheck:client` ва `build:client` гузаштанд. Тестҳо (`014-groups`, `014-calls`, `e2e/014-{groups,calls}`) навишта, вале **ягон бор иҷро нашудаанд**: ягон AC исбот нест.
- T1 кушода аст: `peer.ts` навишта шуд, вале занги воқеӣ байни ду браузер ҳанӯз санҷида нашудааст.
- Фарқ аз нақша: ҷадвали `Call` нест, ҳолати занг дар хотираи сервер аст (занг баъди аз нав сар шудани сервер барқарор намешавад); `GET /calls/config` нест, `iceServers` дар ҷавоби `call:start` ва `call:accept` меояд; ба ҷойи `call:reject` ҳамон `call:end`.
