---
status: draft
change: "020"
spec: changes/020-story-extras/spec.md
created: 2026-12-26
---

# 020 — Нақшаи иҷро

## Decisions

- D1 — Ҳама чиз навъи нави `StoryElement` аст (`QUIZ`, `COUNTDOWN`, `ADD_YOURS`, `TEXT`, `DRAW`), пас ҷойгиркунӣ, Draft ва дастрасии 008 аз нав навишта намешаванд.
- D2 — Расм бо нуқтаҳои 0–1 нисбат ба чорчӯба нигоҳ дошта ва бо SVG кашида мешавад: дар ҳар экран як хел аст.
- D3 — `StoryReminder` нусхаи вақтро дорад. Таймери мавҷуда (5 сония) сатрро нест ва огоҳиномаро дар як транзаксия месозад. Агар Story аллакай ба охир расида бошад, огоҳинома ба профил мебарад.
- D4 — Boomerang дар сервер бо FFmpeg (`Media.effect`). Layout дар браузер бо Canvas, на бо FFmpeg, чунон ки эзоҳи `tz/tasks.md` мегӯяд: файл як бор меравад ва роҳи нави боркунӣ лозим нест.
- D5 — Ҳангоми таҳрир элемент `id`-и худро нигоҳ медорад, пас ҷавобҳо гум намешаванд.

## Contracts

- `POST /api/uploads/init`: `+ effect: "BOOMERANG"` (танҳо видеои Story).
- `PATCH /api/stories/:id {elements, audio}` (15 дақиқа) ё `{aiLabel}`.
- `PUT|DELETE /api/stories/:id/elements/:elementId/reminder`, `GET /api/stories/chains/:chainId`, `POST /api/stories/:id/watch {percent}`.
- Хатоҳо: `EDIT_TIME_OVER`, `ELEMENT_ANSWERED`, `COUNTDOWN_ENDED` 409.

## Tasks

- [x] T1 — Migration `20261226160000_story_extras` · AC: ҳама · files: prisma/
- [x] T2 — Элементҳои нав ва ҷавоби Quiz · AC: 020-AC1, 020-AC2, 020-AC8 · files: server/src/services/storyElements.js
- [x] T3 — Countdown ва Add Yours · AC: 020-AC3 – 020-AC7 · files: server/src/services/{storyReminder,storyChain}.js
- [x] T4 — Boomerang, Layout · AC: 020-AC10 · files: server/src/media/, client/src/features/stories/layout.ts
- [x] T5 — Таҳрир ва вақти тамошо · AC: 020-AC11, 020-AC12, 020-AC13 · files: server/src/services/story.js
- [x] T6 — Экран: Composer, тамошогар, Insights · AC: ҳама · files: client/src/features/stories/
- [ ] T7 — Гузаронидани тестҳо ва дидан дар браузер · AC: ҳама

## Coverage matrix

Тестҳо навишта шудаанд, вале иҷро нашудаанд (фармони Муҳаммадҷон, 2026-12-26).

| AC | Исбот |
|---|---|
| 020-AC1 – AC8, AC10 – AC13 | `server/tests/integration/020-stories.test.js` |
| 020-AC8, AC9, AC10 | `e2e/020-stories.spec.js` |

## Log

- 2026-12-26 — created; T1–T6 навишта шуданд, typecheck ва build гузаштанд. Танҳо фармони FFmpeg-и Boomerang ҷудо санҷида шуд: аз видеои 3-сония 12 сония бе садо баромад.
