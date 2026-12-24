---
status: draft
change: "003"
spec: changes/003-profile-follow-privacy/spec.md
created: 2026-12-24
---

# 003 — Нақшаи иҷро (Профил, обуна ва махфият)

## Approach

Тамоми мантиқи профил, обуна (Follow/Request), ивази Public/Private ва маҳдудиятҳо (Block/Restrict/Mute) дар модули `server/src/modules/profile/` ва интерфейси `client/src/features/profile/` сохта мешавад. Ҳар дархости хондан ва тағйир додан аввал дар API permission boundary-ро месанҷад (сессия, соҳиб будан, Public/Private ва follower-и тасдиқшуда), баъд маълумоти иҷозатдодашударо бармегардонад.

Гузариши Public/Private ва қабул/рад кардани дархостҳо дар транзаксияи база иҷро мешаванд, то ҳисобкунакҳо ва ҳолатҳои `PENDING`/`ACCEPTED` ҳамеша дуруст монанд. Барои UI се забон (`tg`, `ru`, `en`) дар `client/src/features/profile/messages.js` нигоҳ дошта мешавад.

## Decisions

- D1 — Ҳамаи endpoint-ҳои профил, обуна ва маҳдудиятҳо дар `server/src/modules/profile/routes.js` ва сервисҳои дохили ҳамин папка ҷойгир мешаванд (тибқи `docs/STRUCTURE.md`), то ба коди муштарак бе зарурат даст нарасонем.
- D2 — Барои `Block`, `Restrict` ва `Mute` дар модули `profile` ҳолатҳо нигоҳ дошта мешаванд; агар дар `prisma/schema.prisma` ҷадвал/сутуни нав лозим шавад (масалан `Block`, `Restrict`, `Mute`, `links`, `pinnedPostId`), пеш аз тағйир бо Муҳаммадҷон мувофиқа карда мешавад.
- D3 — Ҳолатҳои `Empty`, `Error` (бо имкони Retry) ва `Not Found` дар UI ва API ҷудогона коркард мешаванд, то хатои сервер ҳеҷ гоҳ ҳамчун рӯйхати холӣ нишон дода нашавад.
- D4 — Ҳамаи тағйироти ҳассос (`Public -> Private`, `Private -> Public`, `Follow`, `Accept/Reject`, `Block/Restrict/Mute`) танҳо бо амали ошкори корбар ва сессияи фаъол иҷро мешаванд.

## Contracts

- `GET /api/profiles/:username` — маълумоти профил мувофиқи ҳуқуқи тамошобин (Public ё follower-и тасдиқшуда пурра; бегона дар Private танҳо avatar, username, bio ва ҳисобкунакҳои иҷозатдодашуда).
- `PATCH /api/profiles/me` — таҳрири avatar, ном, bio ва links (танҳо барои соҳиби профил).
- `PATCH /api/profiles/me/visibility` — гузариш байни `PUBLIC` ва `PRIVATE` (дар `PRIVATE -> PUBLIC` дархостҳои `PENDING` худкор `ACCEPTED` мешаванд; дар `PUBLIC -> PRIVATE` follower-ҳои мавҷуда нигоҳ дошта мешаванд).
- `POST /api/follows` / `DELETE /api/follows/:targetId` — обуна шудан (ба Public → `Following`, ба Private → `Requested`), бекор кардани обуна ё дархост; рад кардани обуна ба худ ва такрорӣ.
- `GET /api/follows/requests`, `POST /api/follows/requests/:id/accept`, `POST /api/follows/requests/:id/reject`, `DELETE /api/follows/followers/:id` — идораи дархостҳо ва Remove follower.
- `GET /api/profiles/:username/followers`, `GET /api/profiles/:username/following`, `GET /api/profiles/:username/media` — бо санҷиши дастрасии Private (барои бегона `403`).
- `POST /api/blocks`, `DELETE /api/blocks/:targetId`, ва endpoint-ҳои `restrict` / `mute` — идораи ҳолатҳои маҳдудият танҳо барои соҳиби профил.
- Хатоҳо бо формати стандартии `{ code, messageKey, fieldErrors?, requestId }` бармегарданд.

## Files

- `server/src/modules/profile/routes.js` ва сервисҳои ёрирасон дар `server/src/modules/profile/`
- `server/tests/profile/003-ac.test.js` (санҷишҳои `[003-AC1]` .. `[003-AC19]`)
- `client/src/features/profile/` (компонентҳои саҳифаи профил, Edit Profile, Follow/Requests, Privacy, Block/Restrict/Mute, `messages.js` ба `tg`/`ru`/`en`)
- `client/src/app/[username]/page.js` (саҳифаи кӯтоҳ, ки компонентро аз `features/profile` мегирад)
- `specs/profile-follow-privacy.md` (ҳуҷҷати системавӣ барои профил ва махфият)
- `prisma/schema.prisma` (танҳо дар ҳолати зарурати майдон/ҷадвали нав, бо мувофиқа)

## Tasks

- [x] T1 — Тафтиши schema ва таъмини permission boundary барои профили Public/Private ва сессияи фаъол · AC: 003-AC10, 003-AC13, 003-AC14, 003-AC15, 003-AC19 · files: server/src/modules/profile/, prisma/schema.prisma
- [x] T2 — API-и профил ва таҳрири он (дидан, таҳрири avatar/ном/bio/links, ҳолати холӣ ва Not Found) · AC: 003-AC1, 003-AC2, 003-AC4, 003-AC19 · files: server/src/modules/profile/routes.js
- [x] T3 — API-и обуна ва дархостҳо (Follow, Unfollow, Requested, Accept, Reject, Remove, манъи self/duplicate follow) · AC: 003-AC3, 003-AC8, 003-AC9, 003-AC11 · files: server/src/modules/profile/
- [x] T4 — API-и гузариши Public ↔ Private (қабули худкори Pending дар Private→Public, нигоҳ доштани Followers дар Public→Private) ва Block/Restrict/Mute · AC: 003-AC5, 003-AC6, 003-AC7, 003-AC12, 003-AC16 · files: server/src/modules/profile/
- [x] T5 — UI-и профил дар `client/src/features/profile/` ва `client/src/app/[username]/` бо 3 забон (`tg`, `ru`, `en`), ҳолатҳои Empty / Error+Retry / Not Found · AC: 003-AC1, 003-AC2, 003-AC4, 003-AC5, 003-AC16, 003-AC17, 003-AC18, 003-AC19 · files: client/src/features/profile/, client/src/app/[username]/page.js
- [x] T6 — Навиштани санҷишҳои `[003-AC1]`..`[003-AC19]`, санҷиши браузер (360px/1440px) ва ҳуҷҷати `specs/profile-follow-privacy.md` · AC: 003-AC1..003-AC19 · files: server/tests/profile/003-ac.test.js, specs/profile-follow-privacy.md

## Coverage matrix

| AC | Task | Proven by |
|---|---|---|
| 003-AC1 | T2, T5, T6 | test `[003-AC1] shows profile fields and owner actions by viewer role` |
| 003-AC2 | T2, T5, T6 | test `[003-AC2] persists edited profile fields across reload` |
| 003-AC3 | T3, T6 | test `[003-AC3] rejects self or duplicate follow and updates counters once` |
| 003-AC4 | T2, T5, T6 | test `[003-AC4] shows public profile and empty state when no posts` |
| 003-AC5 | T4, T5, T6 | test `[003-AC5] changes visibility only on explicit confirm` |
| 003-AC6 | T4, T6 | test `[003-AC6] auto-accepts pending requests when switching private to public` |
| 003-AC7 | T4, T6 | test `[003-AC7] keeps existing followers and marks new follows pending on public to private` |
| 003-AC8 | T3, T6 | test `[003-AC8] creates pending request for private account without inflating followers` |
| 003-AC9 | T3, T6 | test `[003-AC9] accepts or rejects follow requests and updates access` |
| 003-AC10 | T1, T6 | test `[003-AC10] hides private posts, reels, stories and lists from non-followers` |
| 003-AC11 | T3, T6 | test `[003-AC11] revokes private access on unfollow or remove` |
| 003-AC12 | T4, T6 | test `[003-AC12] persists block, restrict and mute states for owner only` |
| 003-AC13 | T1, T6 | test `[003-AC13] denies direct API or media URL access to unauthorized private data` |
| 003-AC14 | T1, T6 | test `[003-AC14] blocks unauthenticated profile access and actions` |
| 003-AC15 | T1, T6 | test `[003-AC15] exposes only allowed profile fields at privacy boundary` |
| 003-AC16 | T4, T5, T6 | test `[003-AC16] rolls back and shows retry on mutation failure` |
| 003-AC17 | T5, T6 | test `[003-AC17] renders distinct empty state for empty follow lists` |
| 003-AC18 | T5, T6 | test `[003-AC18] renders error state with retry on fetch failure` |
| 003-AC19 | T1, T2, T5, T6 | test `[003-AC19] renders not found for unknown username and disables actions` |

## Risks

- Вобастагӣ аз `002` (сессия/аутентификатсия ва компонентҳои умумии UI): то ба `main` рафтани `002`, қисми API-и `003`-ро метавон бо header/mock-сессия дар тестҳо санҷид, аммо пайвасткунии ниҳоӣ баъди `002` анҷом мешавад.
- Тағйири эҳтимолии `prisma/schema.prisma` (барои `Block`, `Restrict`, `Mute`, `links`) бояд пешакӣ бо Муҳаммадҷон мувофиқа шавад.

## Log

- 2026-12-24 — T1–T6 бо фармони корбар аз нав иҷро шуданд; spec ва plan ҳанӯз `draft`-анд ва тасдиқи корбарро интизоранд. Фарқ аз нақша:
  - D1: папкаи `server/src/modules/` нест. Код дар `routes/controllers/services` аст (`docs/STRUCTURE.md`), нусхаи дуюми API бардошта шуд.
  - D2: migration `20261224200000_profile_privacy`: ҷадвали `Restriction`, `Profile.links`, `Follow.createdAt`, `Post.pinnedAt`, `Reel.pinnedAt`. Танҳо илова аст. Муҳаммадҷон бояд хабар ёбад.
  - Суроғаҳо дар `specs/profile-follow-privacy.md`, на дар бахши Contracts.
  - AC12 таъсири Block-ро берун мегузорад, вале R-123 онро ҳатмӣ мекунад. Аз рӯйи ТЗ сохта шуд.
  - Санҷишҳо дар `server/tests/integration/003-profile.test.js` ва `e2e/003-profile.spec.js`.
- QR бе китобхонаи нав сохта шуд (`features/profile/qr.ts`).
- 2026-12-24 — `features/shell/AppShell.tsx` бо хабари Муҳаммадҷон иваз шуд: панели рост танҳо дар Home, профил то 1064px, акс дар меню.
