# 011 — Исбот

Тестҳо бо ID-и `[011-ACn]` дар ном. `integration/` дар `server/tests/` аст.

| AC       | Ҳолат | Исбот                                                                                                                                                                                                                                    |
| -------- | ----- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 011-AC1  | ✅    | `integration/011-business.test.js`, `e2e/011-switch.spec.js`                                                                                                                                                                             |
| 011-AC2  | ✅    | `integration/011-business.test.js`, `e2e/011-path.spec.js`, `e2e/011-switch.spec.js`; скриншот: `evidence/011-AC2-1-features.png`, `evidence/011-AC2-2-category.png`, `evidence/011-AC2-3-contact.png`, `evidence/011-AC2-4-confirm.png` |
| 011-AC3  | ✅    | `integration/011-business.test.js`, `e2e/011-switch.spec.js`; скриншот: `evidence/011-AC3-private-warning.png`                                                                                                                           |
| 011-AC4  | ✅    | `integration/011-business.test.js`, `e2e/011-switch.spec.js`                                                                                                                                                                             |
| 011-AC5  | ✅    | `integration/011-business.test.js`, `e2e/011-switch.spec.js`                                                                                                                                                                             |
| 011-AC6  | ✅    | `integration/011-business.test.js`, `e2e/011-switch.spec.js`; скриншот: `evidence/011-AC6-back.png`                                                                                                                                      |
| 011-AC7  | ✅    | `integration/011-business.test.js`, `e2e/011-layout.spec.js`, `e2e/011-switch.spec.js`                                                                                                                                                   |
| 011-AC8  | ✅    | `integration/011-business.test.js`, `e2e/011-switch.spec.js`; скриншот: `evidence/011-AC8-edit.png`                                                                                                                                      |
| 011-AC9  | ✅    | `integration/011-business.test.js`, `e2e/011-path.spec.js`, `e2e/011-switch.spec.js`; скриншот: `evidence/011-AC9-contact.png`                                                                                                           |
| 011-AC10 | ✅    | `integration/011-events.test.js`, `e2e/011-views.spec.js`                                                                                                                                                                                |
| 011-AC11 | ✅    | `integration/011-events.test.js`, `e2e/011-views.spec.js`                                                                                                                                                                                |
| 011-AC12 | ✅    | `integration/011-events.test.js`, `integration/011-schema.test.js`, `e2e/011-views.spec.js`                                                                                                                                              |
| 011-AC13 | ✅    | `integration/011-events.test.js`, `integration/011-insights.test.js`, `e2e/011-views.spec.js`                                                                                                                                            |
| 011-AC14 | ✅    | `integration/011-events.test.js`                                                                                                                                                                                                         |
| 011-AC15 | ✅    | `e2e/011-path.spec.js`, `e2e/011-switch.spec.js`; скриншот: `evidence/011-AC15-own-profile.png`                                                                                                                                          |
| 011-AC16 | ✅    | `integration/011-insights.test.js`, `e2e/011-insights.spec.js`; скриншот: `evidence/011-AC16-week.png`                                                                                                                                   |
| 011-AC17 | ✅    | `integration/011-insights.test.js`, `e2e/011-insights.spec.js`                                                                                                                                                                           |
| 011-AC18 | ✅    | `integration/011-events.test.js`, `integration/011-insights.test.js`, `integration/011-schema.test.js`, `e2e/011-insights.spec.js`                                                                                                       |
| 011-AC19 | ✅    | `integration/011-events.test.js`, `e2e/011-views.spec.js`                                                                                                                                                                                |
| 011-AC20 | ✅    | `integration/011-insights.test.js`, `e2e/011-insights.spec.js`; скриншот: `evidence/011-AC20-empty.png`                                                                                                                                  |
| 011-AC21 | ✅    | `integration/011-insights.test.js`, `e2e/011-insights.spec.js`, `e2e/011-path.spec.js`; скриншот: `evidence/011-AC21-post.png`                                                                                                           |
| 011-AC22 | ✅    | `integration/011-events.test.js`, `integration/011-insights.test.js`, `e2e/011-insights.spec.js`; скриншот: `evidence/011-AC22-reel.png`                                                                                                 |
| 011-AC23 | ✅    | `integration/011-insights.test.js`, `e2e/011-insights.spec.js`, `e2e/011-path.spec.js`                                                                                                                                                   |
| 011-AC24 | ✅    | `integration/011-insights.test.js`, `e2e/011-insights.spec.js`                                                                                                                                                                           |
| 011-AC25 | ✅    | `integration/005-export.test.js`, `integration/011-account.test.js`, `e2e/011-path.spec.js`                                                                                                                                              |
| 011-AC26 | ✅    | `e2e/011-insights.spec.js`, `e2e/011-views.spec.js`                                                                                                                                                                                      |
| 011-AC27 | ✅    | `e2e/011-layout.spec.js`; скриншот: `evidence/011-AC27-*.png`                                                                                                                                                                            |

Роҳи пурраи ду ҳисоб: `e2e/011-path.spec.js`, скриншот: `evidence/011-path-dashboard.png`.

## Санҷиши умумӣ

- 2026-12-25: `npm test` — 464 гузашт, 0 хато. `typecheck:client` ва `build:client` бе хато.
- 2026-12-25: `npm run test:e2e` дар ду қисми ҳамзамон — 319 гузашт, 6 гузаронида нашуд (skip), 1 афтод: `[002-AC22]`. Дар он тугмаи огоҳиномаҳо пеш аз тайёр шудани саҳифа пахш шуд. Алоҳида 5 бор паси ҳам гузашт. Коди он дар 011 иваз нашудааст.
- `[005-AC24]` акнун 13 бахши Settings-ро мешуморад.
- Базаи локалӣ бо `npm run db:local` нав шуд: ҳар ду обунаи қабулшуда ба `FollowEvent` нусха шуданд.
- Скриншотҳои `011-AC27-*` дар 360 ва 1440 px, бо се забон, равшан ва торик.
