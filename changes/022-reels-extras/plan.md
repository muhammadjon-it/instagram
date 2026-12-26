---
status: draft
change: "022"
spec: changes/022-reels-extras/spec.md
created: 2026-12-26
---

# 022 — Нақшаи иҷро

## Decisions

- D1 — Клипҳо аввал як видеои асосӣ мешаванд (`media/clips.js`), баъд роҳи мавҷудаи Reel (садо, Remix, Cover) бе тағйир меравад.
- D2 — Субтитр ба видео часпонида намешавад: онро плеер менависад, пас хомӯш ва иваз кардан бе коркарди нав мумкин аст.
- D3 — Қоидаи Trial дар `viewablePosts` аст, пас ҳар рӯйхат, файл ва пайванд онро худкор риоя мекунад.
- D4 — Равзанаи хурд `<video>`-и алоҳида дар `AppShell` аст, вагарна гузариш ба саҳифаи дигар онро мебандад.

## Tasks

- [x] T1 — Migration `20261226190000_reel_extras` · AC: ҳама · files: prisma/
- [x] T2 — Клипҳо ва суръат · AC: 022-AC1 – 022-AC3 · files: server/src/media/clips.js, server/src/services/reelClips.js
- [x] T3 — Субтитр · AC: 022-AC5 – 022-AC7 · files: server/src/services/subtitles.js, client/src/features/reels/Subtitles.tsx
- [x] T4 — Шаблон ва Trial · AC: 022-AC8, 022-AC9, 022-AC11, 022-AC12 · files: server/src/services/{reelClips,trial}.js
- [x] T5 — Экранҳо ва равзанаи хурд · AC: ҳама · files: client/src/features/reels/
- [ ] T6 — Гузаронидани тестҳо ва дидан дар браузер · AC: ҳама

## Coverage matrix

Тестҳо навишта шудаанд, вале иҷро нашудаанд (фармони Муҳаммадҷон, 2026-12-26).

| AC | Исбот |
|---|---|
| 022-AC1 – AC3, AC5, AC6, AC8, AC9, AC11, AC12 | `server/tests/integration/022-reels.test.js` |
| 022-AC1, AC2, AC5, AC7, AC8, AC10, AC11 | `e2e/022-reels.spec.js` |

## Log

- 2026-12-26 — created; T1–T5 навишта шуданд, typecheck ва build гузаштанд. Пайвасти клипҳо бо FFmpeg дастӣ санҷида шуд. Тестҳо иҷро нашуданд.
- 2026-12-26 — маҳдудият: ба Draft-и якклипаи дар сервер буда клипи дуюм илова намешавад, онро аз нав сохтан лозим аст.
