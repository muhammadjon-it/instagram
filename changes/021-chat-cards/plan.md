---
status: draft
change: "021"
spec: changes/021-chat-cards/spec.md
created: 2026-12-26
---

# 021 — Нақшаи иҷро

## Decisions

- D1 — Пурсиш ва чорабинӣ худи паём аст (`Message.poll`, `Message.plan`): дастрасӣ, канали зинда, Unsend ва Report аз нав навишта намешаванд.
- D2 — Нестшавиро таймери мавҷуда мекунад, на ҳодисаи бастан: баъди бозоғозии сервер ҳам кор мекунад. Фарқи вақт то 5 сония аст.
- D3 — Реҷа хосияти чат аст, аломати `vanish` хосияти паём: хомӯш кардани реҷа паёмҳои пештараро наҷот намедиҳад.
- D4 — Фон файли алоҳида (`chat-wallpaper`) ва сутуни худи иштирокчӣ аст.

## Tasks

- [x] T1 — Migration `20261226180000_chat_cards` · AC: ҳама · files: prisma/
- [x] T2 — Пурсиш, чорабинӣ, маҳкам · AC: 021-AC6 – 021-AC8, 021-AC11 – 021-AC13 · files: server/src/services/chatCards.js
- [x] T3 — Худнестшаванда · AC: 021-AC1 – 021-AC5 · files: server/src/services/vanish.js
- [x] T4 — Фон ва ҷавоби тайёр · AC: 021-AC9, 021-AC10 · files: server/src/services/{conversation,quickReply}.js
- [x] T5 — Экранҳо · AC: ҳама · files: client/src/features/direct/
- [ ] T6 — Гузаронидани тестҳо ва дидан дар браузер · AC: ҳама

## Coverage matrix

Тестҳо навишта шудаанд, вале иҷро нашудаанд (фармони Муҳаммадҷон, 2026-12-26).

| AC | Исбот |
|---|---|
| 021-AC1 – AC4, AC6 – AC13 | `server/tests/integration/021-chats.test.js` |
| 021-AC5, AC6, AC10, AC11 | `e2e/021-chats.spec.js` |

## Log

- 2026-12-26 — created; T1–T5 навишта шуданд, typecheck ва build гузаштанд. Тестҳо иҷро нашуданд.
