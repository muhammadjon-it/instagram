---
status: draft
change: "019"
spec: changes/019-profile-saved/spec.md
created: 2026-12-26
---

# 019 — Нақшаи иҷро

## Decisions

- D1 — Тартиб рӯйхати `id` дар `Profile.gridOrder` аст, на рақам дар пост: пост бе тағйир мемонад.
- D2 — Кашидан бо Pointer Events, бе китобхонаи нав.
- D3 — Ёдраскунӣ бо таймери мавҷуда (5 сония), сатр ва огоҳинома дар як транзаксия.
- D4 — R-153 дар 013 сохта шуда буд (`features/notes/ProfileNote.tsx`), кори нав надорад.

## Tasks

- [x] T1 — Migration `20261226170000_profile_saved` · AC: ҳама · files: prisma/
- [x] T2 — Тартиби тӯр ва мусиқӣ · AC: 019-AC3 – 019-AC7 · files: server/src/services/{profile,profileContent}.js
- [x] T3 — Қоидаи қайдҳо · AC: 019-AC8 – 019-AC11 · files: server/src/services/{tagPolicy,postDetails}.js
- [x] T4 — Ҷустуҷӯ, ёддошт, ёдраскунӣ · AC: 019-AC1, 019-AC12, 019-AC13 · files: server/src/services/save.js
- [x] T5 — Экранҳо · AC: ҳама · files: client/src/features/{profile,settings,interactions}/
- [ ] T6 — Гузаронидани тестҳо ва дидан дар браузер · AC: ҳама

## Coverage matrix

Тестҳо навишта шудаанд, вале иҷро нашудаанд (фармони Муҳаммадҷон, 2026-12-26).

| AC | Исбот |
|---|---|
| 019-AC1, AC3, AC5, AC6, AC8 – AC13 | `server/tests/integration/019-profile.test.js` |
| 019-AC4, AC7, AC9, AC12 | `e2e/019-profile.spec.js` |
| 019-AC2 | тестҳои 013 |

## Log

- 2026-12-26 — created; T1–T5 навишта шуданд, typecheck ва build гузаштанд, migration ба базаи локалӣ зада шуд. Тестҳо иҷро нашуданд.
