---
status: approved
change: "011"
spec: changes/011-business-insights/spec.md
created: 2026-12-25
---

# 011 — Нақшаи иҷро (Business ва омор)

## Approach

Аввал ҳар ҳодисае, ки омор мехоҳад, бо вақташ сабт мешавад (тамошо, мубодила, обуна, дидани профил). Баъд гузариш ба Business, баъд ҳисобҳо бо SQL аз ҳамин сабтҳо, дар охир экранҳо. Шумораи тайёр нигоҳ дошта намешавад, пас бекор кардани амал оморро худ аз худ дуруст мекунад. Ҳар вазифа аз тести сурхи `[011-ACn]` сар мешавад.

## Decisions

- D1 — Ҷадвали `Business` (`accountId`, `category`, `phone`, `email`, `address`, `showPhone`, `showEmail`, `showAddress`). `Account.accountType` мемонад ва танҳо он мегӯяд, ки Business фаъол аст. Бозгашт танҳо `accountType`-ро иваз мекунад.
- D2 — Гузариш як транзаксия: қулфи ҳисоб, `Business`, `accountType` ва, агар лозим бошад, Public. Қисми Public аз `setVisibility` (`account.js`) ба функсияи умумӣ мебарояд, то дархостҳои интизор ва `privateSince` дар ҳар ду ҷо якхела иваз шаванд. Ҳисоби Private бе `makePublic: true` `409 PUBLIC_REQUIRED` мегирад.
- D3 — Тамошои пост ба ҳамон `PostView` меравад. `POST /api/posts/:id/views` барои пост ва Reel як хизмат дорад, `/api/reels/:id/views` мемонад.
- D4 — Watch History ва холи мавзӯъ (`view.js`, `interest.js`) шарти `kind = REEL` мегиранд, то тамошои пост онҳоро иваз накунад (AC14). 012 худаш ҳал мекунад, ки тамошои постро чӣ тавр истифода барад.
- D5 — Ҷадвалҳои нав, ҳар сатр як ҳодиса бо вақт: `StoryOpen` (ҳар кушодани Story; `StoryView` барои рӯйхати тамошобинон мемонад), `PostShare` (ҳар қабулкунанда ё Story, дар `markShare`), `FollowEvent` (`gained`, `followerId`, `followingId`, `postId?`), `ProfileView` (танҳо барои профили Business).
- D6 — `FollowEvent` дар `services/followLog.js` дар ҳамон транзаксия бо обуна навишта мешавад. Ҷойҳо: `follow.js` (обуна, қатъ, қабул), `account.js` (қабули ҳама ҳангоми Public), `restriction.js` (Block), `accountRemoval.js`. Танҳо обунаи `ACCEPTED` ҳисоб аст, рад кардани дархост не.
- D7 — Migration обунаҳои мавҷударо ба `FollowEvent` ва тамошоҳои мавҷудаи Story-ро ба `StoryOpen` бо вақти худашон нусха мекунад. Ҳеҷ ҷадвал ва сутун нест намешавад.
- D8 — Обуна аз Reel: `POST /api/follows { followingId, fromPostId? }`. Сервер месанҷад, ки ин Reel аз ҳамон муаллиф ва барои бинанда дастрас аст, вагарна обуна бе манбаъ сабт мешавад. Дар омор ҳар обуначӣ барои як Reel як бор.
- D9 — `services/insights.js`: ҳудуди давра аз минтақаи `Profile.timeZone`, агар холӣ бошад аз `timeZone`-и браузер (номи IANA санҷида мешавад). Лайк, шарҳ ва бознашр бо ҳамон шарти `notBlocked` ва `countedComments`, ки шумораи зери постро медиҳад (AC23).
- D10 — Ҳуқуқ аз як ҷо: `requireBusiness(db, viewerId)`. Омори мавод танҳо барои `authorId = viewerId`; маводи бегона ва номавҷуд ҷавоби якхела мегиранд.
- D11 — Браузер: `useSeen` (IntersectionObserver, 50%, 1 сония) барои акс ва Carousel. Дар `VideoPlayer` ба ҷойи `loop` ҳамон тарзи Reel (`onEnded` → аз аввал), то такрор ҳисоб шавад. Хатои сабт хомӯш мемонад.
- D12 — Панел `/business`, омори мавод `/business/posts/[id]`. Диаграмма ва китобхонаи нав нест, танҳо рақамҳо ва рӯйхат.
- D13 — ADR-0039: омор аз ҳодисаҳо ҳисоб мешавад, на аз шумораи тайёр.

## Contracts

- `GET /api/business` → `{ accountType, category, phone, email, address, showPhone, showEmail, showAddress }`, танҳо барои худам.
- `POST /api/business { category, phone?, email?, address?, showPhone?, showEmail?, showAddress?, makePublic? }` гузариш, `PATCH /api/business` таҳрир, `DELETE /api/business` бозгашт ба Personal.
- `GET /api/profiles/…` майдони `business: { category, phone?, email?, address? } | null` мегирад, танҳо бо маълумоти иҷозатшуда. `POST /api/profiles/:id/views`.
- `POST /api/posts/:id/views` → `{ viewId }`.
- `GET /api/insights?period=day|week|month&timeZone=` → `{ views, reach, likes, comments, shares, saves, engagement, profileViews, followers: { gained, lost, net } }`.
- `GET /api/insights/posts?cursor=` → маводи худам бо Views ва Engagement. `GET /api/insights/posts/:id` → омори пурра, барои Reel бо `watchedMs`, `completedShare`, `follows`.
- Хатоҳо: `409 PUBLIC_REQUIRED`, `403 BUSINESS_ONLY`, `400` бо номи майдон.

## Files

| Кӣ                 | Файл                                                                                                                                                                                                     | Чаро                                |
| ------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------- |
| Нав                | `server/src/services/{business,insights,followLog,profileView}.js` ва route/controller-ҳо, `client/src/features/business/`, `client/src/app/(app)/business/`                                             | кори асосӣ                          |
| 003, 005, 007      | `services/{account,follow,restriction,profile,accountRemoval,dataExport}.js`, `features/profile/{ProfileHeader,ProfileScreen,useProfile}`, `features/settings/{sections,SettingsSection,messages}`       | гузариш, Contact, Settings          |
| 004, 006, 008, 010 | `services/{view,interest,story,shareMark}.js`, `features/posts/{PostCard,PostPage,VideoPlayer,OwnPostMenu}.tsx`, `features/interactions/PostDialog.tsx`, `features/reels/{ReelDetails,OwnReelItems}.tsx` | сабти тамошо, «Омор», обуна аз Reel |
| Муштарак           | `prisma/`, `shared/i18n/errors.ts`, `docs/STRUCTURE.md`                                                                                                                                                  | ҷадвалҳо, хатоҳо                    |

## Tasks

- [x] T1 — Migration: `Business`, `StoryOpen`, `PostShare`, `FollowEvent`, `ProfileView`, нусхаи сабтҳои мавҷуда, ADR-0039 · AC: 011-AC12, 011-AC18 · files: prisma/, docs/adr/, server/tests/integration/011-schema.test.js
- [x] T2 — Гузариш ба Business ва бозгашт, категория, Contact, профил дар сервер · AC: 011-AC1, 011-AC3–AC9, 011-AC24 · files: server/src/services/{business,account,profile}.js, server/tests/integration/011-business.test.js
- [x] T3 — Сабти ҳодисаҳо: тамошои пост ва Story, мубодила, обуна, дидани профил · AC: 011-AC10–AC14, 011-AC18, 011-AC19, 011-AC22 · files: server/src/services/{view,interest,story,shareMark,followLog,profileView}.js, server/tests/integration/011-events.test.js
- [x] T4 — Омори давра ва омори ҳар мавод · AC: 011-AC13, 011-AC16–AC18, 011-AC20–AC24 · files: server/src/services/insights.js, server/tests/integration/011-insights.test.js
- [x] T5 — Ҳазфи ҳисоб ва Data Download · AC: 011-AC25 · files: server/src/services/{accountRemoval,dataExport}.js, server/tests/integration/011-account.test.js
- [x] T6 — Settings: гузариш бо қадамҳо, таҳрир, бозгашт; категория ва Contact дар профил · AC: 011-AC1–AC9 · files: client/src/features/{business,settings,profile}/, e2e/011-switch.spec.js
- [x] T7 — Сабти тамошо дар браузер: акс, Carousel, видео · AC: 011-AC10, 011-AC11, 011-AC26 · files: client/src/features/{posts,interactions}/, e2e/011-views.spec.js
- [x] T8 — Панел, рӯйхати мавод ва омори ҳар мавод · AC: 011-AC15–AC17, 011-AC20–AC22, 011-AC26 · files: client/src/features/business/, client/src/app/(app)/business/, e2e/011-insights.spec.js
- [x] T9 — 360 ва 1440 px, се забон, торик, клавиатура, роҳи пурраи ду ҳисоб, specs ва evidence · AC: 011-AC27 · files: e2e/011-{layout,path}.spec.js, specs/business.md, changes/011-business-insights/evidence.md

## Coverage

| AC              | Вазифа | Исбот                                                        |
| --------------- | ------ | ------------------------------------------------------------ |
| AC1–AC9         | T2, T6 | integration ва e2e, аз ҷумла Private бе розигӣ               |
| AC10–AC12, AC14 | T3, T7 | integration, e2e бо вақт ва ҳаракати саҳифа                  |
| AC13            | T3, T4 | integration: 3 ва 1 тамошо → Views 4, Reach 2                |
| AC15            | T8     | e2e                                                          |
| AC16–AC18, AC20 | T4, T8 | integration бо вақти ивазшуда ва ду минтақаи вақт, e2e       |
| AC19            | T3     | integration                                                  |
| AC21–AC23       | T4, T8 | integration: рақам бо шумораи зери пост муқоиса мешавад, e2e |
| AC24            | T2, T4 | ҷадвали тест: ҳар дархост × соҳиб, Personal, бегона, меҳмон  |
| AC25            | T5     | integration                                                  |
| AC26, AC27      | T7–T9  | e2e, скриншотҳо                                              |

## Risks

- `FollowEvent` дар панҷ ҷо навишта мешавад. Агар як ҷо фаромӯш шавад, афзоиш нодуруст мешавад: тести T3 баъди ҳар амал ҷамъи ҳодисаҳоро бо шумораи воқеии обуначиён муқоиса мекунад.
- Ба ҷойи `loop` навиштани такрор ба плеери лента мерасад: тестҳои 004 бояд бе тағйир гузаранд.
- Лента барои ҳар пост як дархости иловагӣ мефиристад. Он хурд аст ва хондани лентаро намебандад.
- Дар базаи калон ҳисоби SQL суст мешавад. Барои лоиҳаи имтиҳонӣ кифоя аст, индексҳо дар T1 ҳастанд.

## Log

- 2026-12-25 — навишта шуд, тасдиқро интизор аст.
- 2026-12-25 — Ваҳоб spec ва нақшаро тасдиқ кард, бо чор пешниҳод: тамос баъди бозгашт пинҳон мемонад, Stories дар шумораи умумӣ, давраҳо 1, 7 ва 30 рӯз, 18 категория.
- 2026-12-25 — T1–T5 (сервер) тайёр: ҷадвалҳо, гузариш, сабти ҳодисаҳо, омор, ҳазфи ҳисоб. Тестҳои `integration/011-*` гузаштанд.
- 2026-12-25 — T6–T8 (браузер) тайёр: Settings, Contact, панел, омори мавод, сабти тамошо.
- 2026-12-25 — фарқ аз нақша: `loop` танҳо дар видеои пости ягона иваз шуд, дар карусел монд, чунки он ҷо такрор ҳисоб намешавад. `GET /api/business` майдони `visibility` низ дорад, то огоҳии Private дуруст барояд. Тамошои видеои пост ва Reel-и лента бо ҳамон `useWatch` сабт мешавад, пас Reel-и дар лента дидашуда ба Watch History медарояд.
- 2026-12-25 — T9 тайёр: 360 ва 1440 px, се забон, торик, клавиатура, роҳи ду ҳисоб, `specs/business.md`, ADR-0039, `evidence.md`.
