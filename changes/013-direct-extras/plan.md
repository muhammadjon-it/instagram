---
status: draft
change: "013"
spec: changes/013-direct-extras/spec.md
created: 2026-12-26
---

# 013 — Нақшаи иҷро

## Decisions

- D1 — Маҳкам, Mute, Archive ва мавзӯъ сутунҳои `ConversationParticipant`-анд: `pinnedAt`, `mutedUntil`, `archivedAt`, `theme`. Пас онҳо худ аз худ танҳо барои як кас ва дар ҳамаи дастгоҳҳоянд. «То бекор кардан» санаи хеле дур аст.
- D2 — Папкаи `ARCHIVED` дар `chatRows.js` ҳисоб мешавад, дар ҳамон ҷое, ки `CHATS` ва `REQUESTS`. Ҳадди 3 чати маҳкам зери қулфи ҳисоб санҷида мешавад.
- D3 — `ScheduledMessage` ҷадвали алоҳида аст, на `Message`: пас ҳеҷ рӯйхат ё шумора онро намебинад. `sendAt` бо UTC.
- D4 — Таймери сервер ҳар 5 сония паёмҳои расидаро мегирад ва бо `messages.send` мефиристад. `clientMessageId = scheduled:<id>` ва индекси ягонаи мавҷуда такрорро манъ мекунад, ҳатто агар сервер дар миёна хомӯш шавад.
- D5 — Тарҷума: қисми умумии `translation.js` (017) ҷудо мешавад, паём бо санҷиши иштирокчӣ. Матни чат дар cache-и сервер намемонад. Розигӣ дар `localStorage`-и браузер.
- D6 — Note: сервер тайёр аст, танҳо `client/src/features/notes/`.
- D7 — `Instant` (муаллиф, файл, матн, аудитория, `expiresAt`, `undoneAt`) ва `InstantRecipient` (`openedAt`). Рӯйхати қабулкунандагон ҳангоми фиристодан сабт, ҳуқуқ ҳангоми кушодан аз нав санҷида мешавад.
- D8 — Файли Instant навъи нави `instant` дорад ва аз `GET /api/media/:id` ба қабулкунанда дода намешавад. Кушодан `POST /api/instants/:id/open` аст: сатрро як бор қайд мекунад ва худи аксро бо `no-store` бармегардонад.
- D9 — Ҷавоб ба Instant паёми оддии Direct аст.

## Contracts

- `PATCH /api/conversations/:id { pinned?, mute?, archived?, theme? }`; `GET /api/conversations?folder=archived`. Хато: 409 `PIN_LIMIT`.
- `GET|POST /api/conversations/:id/scheduled`, `PATCH|DELETE /api/scheduled/:id`, `POST /api/scheduled/:id/send`.
- `POST /api/messages/:id/translation { language }`.
- `GET /api/instants`, `POST /api/instants`, `POST /api/instants/:id/{open,undo,reply}`, `GET /api/instants/archive`, `DELETE /api/instants/:id`, `POST /api/instants/:id/story`.

## Tasks

- [x] T1 — Migration: сутунҳо, `ScheduledMessage`, `Instant`, `InstantRecipient` · AC: 013-AC5 · files: prisma/
- [x] T2 — Маҳкам, Mute, Archive ва мавзӯъ дар сервер · AC: 013-AC1, 013-AC2, 013-AC3, 013-AC4, 013-AC5 · files: server/src/services/{chatRows,conversation,message}.js
- [x] T3 — Ҳамон дар экран: меню, папкаи «Бойгонӣ», мавзӯъ · AC: 013-AC1, 013-AC2, 013-AC3, 013-AC4 · files: client/src/features/direct/
- [x] T4 — Паёми ба вақт мондашуда: сервер ва таймер · AC: 013-AC6, 013-AC8, 013-AC9, 013-AC10 · files: server/src/services/scheduled.js, server/src/server.js
- [x] T5 — Интихоби вақт ва рӯйхати интизор дар экран · AC: 013-AC6, 013-AC7, 013-AC9, 013-AC10 · files: client/src/features/direct/
- [x] T6 — Тарҷумаи паём · AC: 013-AC11, 013-AC12 · files: server/src/services/translation.js, client/src/features/direct/
- [x] T7 — Экрани Note дар Messages ва профил · AC: 013-AC13, 013-AC14 · files: client/src/features/notes/
- [x] T8 — Instants: сервер, файл, тозакунӣ · AC: 013-AC17, 013-AC18, 013-AC19, 013-AC20, 013-AC21 · files: server/src/services/instant.js, server/src/media/
- [x] T9 — Instants: камера, тамошо, Archive · AC: 013-AC15, 013-AC16, 013-AC17, 013-AC18, 013-AC20, 013-AC21 · files: client/src/features/instants/
- [x] T10 — Нусхаи маълумот, ҳазфи ҳисоб, specs, PROGRESS · AC: 013-AC22 · files: server/src/services/{dataExport,accountRemoval}.js, specs/

## Coverage matrix

Тестҳо бо номи `[013-ACn]` навишта мешаванд, вале бо хоҳиши Муҳаммадҷон (2026-12-26) танҳо баъди гуфтаи ӯ гузаронида мешаванд. То он вақт ягон AC исбот ҳисоб намешавад.

| AC | Task | Исбот |
|---|---|---|
| 013-AC1 – AC5 | T2, T3 | сервер ва браузер |
| 013-AC6 – AC10 | T4, T5 | сервер бо соати сохта, браузер |
| 013-AC11, AC12 | T6 | сервер бо хидмати сохта, браузер |
| 013-AC13, AC14 | T7 | `e2e/013-notes.spec.js` |
| 013-AC15 – AC21 | T8, T9 | сервер; браузер бо камераи сохтаи Chrome |
| 013-AC22 | T10 | браузер, скриншотҳо |

## Risks

- `readChats` дар 014 низ тағйир меёбад: аввал 013, баъд 014.
- Файлҳои Ваҳоб (`features/direct`, `features/profile`, `services/`) иваз мешаванд: пеш аз merge ба ӯ гуфтан.

## Log

- 2026-12-26 — created.
- 2026-12-26 — Муҳаммадҷон гуфт, ки код навишта шавад («ман рози хастам») ва тестҳо то фармони ӯ иҷро нашаванд. `status` ҳанӯз `draft` аст: тасдиқи расмӣ («утверждаю») лозим.
- 2026-12-26 — T1–T10: код навишта шуд, `typecheck:client` ва `build:client` гузаштанд. Тестҳо (`013-chats`, `013-instants`, `e2e/013-{direct,instants,notes}`) навишта, вале **ягон бор иҷро нашудаанд**: ягон AC исбот нест.
- Фарқ аз нақша: бойгонӣ папка нест, балки нишонаи `archivedAt` дар CHATS; рамзи хато `CHAT_PIN_LIMIT`; ба ҷойи `undoneAt` сатри қабулкунандаи нодида нест мешавад; `/instants/:id/story` нест, акс ба Create Story-и мавҷуда меравад.
