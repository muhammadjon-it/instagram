---
status: draft
change: "026"
spec: changes/026-post-tools/spec.md
created: 2026-12-26
---

# 026 — Нақшаи иҷро

## Decisions

- D1 — Слайдҳо баъди нашр иваз мешаванд: ADR-0042 қарори ADR-0032-ро танҳо дар ҳамин қисм тағйир медиҳад.
- D2 — Муқоваи тӯр ду рақам аст (фоиз аз чап ва боло), браузер онро бо `object-position` мегузорад. Акс аз нав сохта намешавад.
- D3 — Гирифтани бознашр ва манъи он як амал аст (`repostsOff`), то байни онҳо бознашри нав нагузарад.

## Tasks

- [x] T1 — Migration `20261226210000_post_tools` · AC: ҳама · files: prisma/
- [x] T2 — Слайдҳо, матн ва муқова · AC: 026-AC1 – 026-AC3 · files: server/src/services/{slides,slideOptions}.js
- [x] T3 — Таҳрири шарҳ · AC: 026-AC4, 026-AC5 · files: server/src/services/comment.js
- [x] T4 — Бознашр ва қатори Stories · AC: 026-AC6, 026-AC7 · files: server/src/services/{post,repost,storyBar}.js
- [x] T5 — Экранҳо · AC: ҳама · files: client/src/features/{posts,interactions,stories}/
- [ ] T6 — Гузаронидани тестҳо · AC: ҳама

## Coverage matrix

Тестҳо навишта шудаанд, вале иҷро нашудаанд (фармони Муҳаммадҷон, 2026-12-26).

| AC | Исбот |
|---|---|
| 026-AC1 – AC7 | `server/tests/integration/026-posts.test.js` |

## Log

- 2026-12-26 — created; T1–T5 навишта шуданд, typecheck гузашт. Амалҳои сервер дар як транзаксияи бозпасгирифта санҷида шуданд. Тестҳо иҷро нашуданд, e2e навишта нашудааст.
- 2026-12-26 — маҳдудият: матни слайд танҳо баъди нашр илова мешавад («Интихобҳо» дар менюи пост), дар Create ҳанӯз не.
