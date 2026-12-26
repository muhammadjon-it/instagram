---
status: draft
change: "023"
spec: changes/023-lists-channels/spec.md
created: 2026-12-26
---

# 023 — Нақшаи иҷро

## Decisions

- D1 — Канал ҳамон гурӯҳ (`Conversation`) бо нишонаи `isChannel` аст: паём, emoji, пурсиш ва маҳкам кардан аз нав навишта нашуд.
- D2 — Қоидаи Story дар як ҷо мемонад (`storyAccess.js`), пас навор, пайванд, файл ва Highlight якхела кор мекунанд.
- D3 — «Story-ро пинҳон кардан» рӯйхати махсус бо id `story-hidden` аст, то экран ва API барои ҳамаи рӯйхатҳо як бошад.
- D4 — Дар migration калиди `Conversation.adminId` бо `NOT VALID` илова шуд: сатрҳои пештара санҷида намешаванд, вагарна базаи кӯҳна метавонад рад кунад.

## Tasks

- [x] T1 — Migration `20261226200000_lists_channels` · AC: ҳама · files: prisma/
- [x] T2 — Рӯйхатҳо ва пинҳон кардан · AC: 023-AC1 – 023-AC4 · files: server/src/services/{peopleLists,storyAccess,story,note,instant}.js
- [x] T3 — Канал · AC: 023-AC5 – 023-AC8 · files: server/src/services/channel.js
- [x] T4 — Шарҳ, ҷой ва вақти Note · AC: 023-AC9, 023-AC10 · files: server/src/services/note.js, client/src/features/notes/
- [x] T5 — Экранҳо · AC: ҳама · files: client/src/features/{lists,channels}/
- [ ] T6 — Қисми Live-и R-163 · баъди 015, ки ҳанӯз сохта нашудааст
- [ ] T7 — Гузаронидани тестҳо ва дидан дар браузер · AC: ҳама

## Coverage matrix

Тестҳо навишта шудаанд, вале иҷро нашудаанд (фармони Муҳаммадҷон, 2026-12-26).

| AC | Исбот |
|---|---|
| 023-AC1 – AC10 | `server/tests/integration/023-lists.test.js` |

## Log

- 2026-12-26 — created; T1–T5 навишта шуданд, typecheck гузашт. Тестҳо иҷро нашуданд, тести браузер (e2e) навишта нашудааст. Саҳифаҳои сайт дар Chrome бехато кушода шуданд, амалҳои сервер дар як транзаксияи бозпасгирифта санҷида шуданд, дар экран дастӣ санҷида нашудаанд.
