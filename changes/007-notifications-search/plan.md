---
status: approved
change: "007"
spec: changes/007-notifications-search/spec.md
created: 2026-12-24
---

# 007 — Нақшаи иҷро (Огоҳиномаҳо ва Search)

## Approach

Аввал сервер: ҷадвалҳо, огоҳиномаҳо, баъд ҷустуҷӯ. Баъд экранҳо. Дастрасӣ, рӯйхати одамон, саҳифаҳо ва обуна аз 003–006 гирифта мешаванд. Китобхонаи нав лозим нест. Ҳар вазифа аз тести сурхи `[007-ACn]` сар мешавад. Код танҳо баъди тасдиқи spec ва ин нақша.

## Decisions

- D1 — Огоҳинома дар ҳамон транзаксияи худи амал навишта мешавад: ё ҳарду ҳастанд, ё ҳеҷ кадом.
- D2 — Калиди ягонаи база (гиранда, кунанда, навъ, объект) такрорро манъ мекунад. Бекор кардани амал сатрро пинҳон мекунад, на нест, пас лайки дубора огоҳиномаи нав намешавад.
- D3 — Дастрасӣ ҳангоми хондан санҷида мешавад (`viewablePosts`, `notBlocked`), пас Block ва Private дарҳол таъсир мекунанд.
- D4 — Шумораи нохонда бо `GET /api/auth/me` меояд ва ҳар 30 сония ва ҳангоми баргаштан ба саҳифа нав мешавад. Socket.IO дар client бо 009 меояд, пас ҳоло пакети нав лозим нест.
- D5 — Функсияи SQL `search_key` ҳарфҳоро хурд карда, ба як шакл меорад (ҳ, х → h; ҷ, ч → j; ӣ → i; қ → k; ғ → g; ӯ → u). Он дар migration аст ва ҳам барои матни корбар, ҳам барои ном истифода мешавад, пас ду қоидаи гуногун намешавад.
- D6 — Ҷадвали `PostTag` ҳангоми нашр ва таҳрир пур мешавад, постҳои пешинаро migration пур мекунад. Қоидаи шинохти ҳештег ҳамон қоидаи `captionText.ts` аст.
- D7 — Таърих ID-и ҳисоб, пост ё номи ҳештегро нигоҳ медорад, на матни ҷустуҷӯро.
- D8 — Матни ҷустуҷӯ ва филтр дар суроғаи саҳифаанд (`/explore?q=&type=`), то тугмаи бозгашт аз профил натиҷаро баргардонад.
- D9 — Навъҳо: `LIKE`, `COMMENT`, `REPLY`, `COMMENT_LIKE`, `MENTION`, `REPOST`, `FOLLOW`, `FOLLOW_REQUEST`, `FOLLOW_ACCEPTED`. Навъҳои 008–015 баъдтар ба ҳамон рӯйхат илова мешаванд.

## Contracts

- `GET /api/notifications?filter=all|following&cursor=` → `{ notifications, nextCursor }`. `Notification = { id, kind, actor, post | null, available, text?, createdAt, read }`.
- `POST /api/notifications/:id/read`, `POST /api/notifications/read` → `{ unread }`.
- `GET /api/auth/me` → `unread: { notifications }`.
- Requests: дархостҳои мавҷудаи `/api/follows`.
- `GET /api/search?q=&type=top|accounts|posts|tags&cursor=`. Матн 1–100 аломат.
- `GET /api/search/tags/:tag?cursor=` → `{ tag, postCount, posts, nextCursor }`.
- `GET`, `POST`, `DELETE /api/search/history`, `DELETE /api/search/history/:id`.
- `PATCH /api/settings` → `mutedNotifications`.
- Ҷадвалҳои нав: `Notification`, `PostTag`, `SearchHistory`.

## Tasks

- [x] T1 — Ҷадвалҳо, `search_key` ва пур кардани `PostTag` · AC: 007-AC3, 007-AC23, 007-AC26 · files: prisma/, server/tests/integration/007-schema.test.js
- [x] T2 — Сохтани огоҳинома дар лайк, шарҳ, бознашр, обуна ва тавсиф · AC: 007-AC1–AC5, 007-AC14 · files: server/src/services/{notification,mentions,like,comment,repost,follow,post}.js, server/tests/integration/007-create.test.js
- [x] T3 — Рӯйхат, филтр, хондан, шумора, дастрасӣ · AC: 007-AC6–AC9, 007-AC11–AC13 · files: server/src/{routes,controllers}/notification.*, server/src/controllers/auth.controller.js, server/tests/integration/007-list.test.js
- [x] T4 — Навъҳои огоҳинома дар Settings (005-T19) · AC: 007-AC15, 005-AC32 · files: server/src/services/settings.js, client/src/features/settings/, server/tests/integration/005-notifications.test.js, e2e/005-settings.spec.js
- [x] T5 — Ҷустуҷӯи ҳисобҳо: мувофиқат, тартиб, дастрасӣ · AC: 007-AC21–AC23, 007-AC27 · files: server/src/services/search.js, server/src/{routes,controllers}/search.*, server/tests/integration/007-accounts.test.js
- [x] T6 — Постҳо, ҳештегҳо, Top ва саҳифаи ҳештег · AC: 007-AC19, 007-AC26, 007-AC27 · files: server/src/services/{search,tags,post}.js, server/tests/integration/007-posts-tags.test.js
- [x] T7 — Таърихи шахсӣ · AC: 007-AC24, 007-AC25, 007-AC28 · files: server/src/services/searchHistory.js, server/tests/integration/007-history.test.js
- [x] T8 — Экрани огоҳиномаҳо: панел, саҳифа, Requests, шумора · AC: 007-AC6–AC12, 007-AC16 · files: client/src/features/notifications/, client/src/features/shell/NotificationsPanel.tsx, client/src/app/(app)/notifications/, e2e/007-notifications.spec.js
- [x] T9 — Экрани ҷустуҷӯ ва таърих · AC: 007-AC17–AC25, 007-AC29 · files: client/src/features/search/, client/src/app/(app)/explore/, e2e/007-search.spec.js
- [x] T10 — Саҳифаи ҳештег · AC: 007-AC26 · files: client/src/app/(app)/tags/, e2e/007-tags.spec.js
- [x] T11 — Телефон, забонҳо, намуди торик, клавиатура, роҳи Мадина ва Алӣ, specs ва evidence · AC: 007-AC30 · files: e2e/007-layout.spec.js, e2e/007-path.spec.js, specs/, changes/007-notifications-search/evidence.md
- [ ] T12 — Reels баъди 010, Places ва Audio баъди 017 · AC: 007-AC20

## Coverage

| AC              | Вазифа | Исбот                                                     |
| --------------- | ------ | --------------------------------------------------------- |
| AC1–AC5, AC14   | T1, T2 | integration `[007-ACn]`, барои AC3 ҳашт дархости ҳамзамон |
| AC6–AC13        | T3, T8 | integration ва e2e `[007-ACn]`                            |
| AC15            | T4     | integration ва e2e `[005-AC32] [007-AC15]`                |
| AC16–AC18       | T8, T9 | e2e `[007-ACn]`, барои AC18 ҷавоби деромада               |
| AC19, AC21–AC29 | T5–T10 | integration ва e2e `[007-ACn]`                            |
| AC20            | T12    | баъди 010 ва 017                                          |
| AC30            | T11    | e2e `[007-AC30]`, скриншотҳо                              |

## Risks

- Файлҳои Муҳаммадҷон тағйир меёбанд: `like.js`, `comment.js`, `repost.js`, `post.js`, `auth.controller.js`, `features/shell/`, `app/(app)/{explore,tags}/`. Пеш аз T2 розигии ӯ лозим аст.
- `prisma/` муштарак аст: пеш аз T1 ба ӯ гуфтан, баъди merge `npm run db:local`.
- Саҳифаи `/explore` бо 012 муштарак аст: 007 майдон ва натиҷаҳоро месозад, шабакаро ӯ зери он мегузорад.
- `search_key` «ч» ва «ҷ»-ро як мекунад, пас баъзан натиҷаи зиёдатӣ мебарояд. Мувофиқати дақиқ болотар меистад.

## Log

- 2026-12-24 — навишта шуд. Ваҳоб онро тасдиқ кард, Муҳаммадҷон ба тағйири файлҳояш розӣ аст (аз суханони Ваҳоб).
- 2026-12-24 — T1–T11 тайёр. Тестҳои сервер дар ду файл ҷамъ шуданд: `007-notifications.test.js` ва `007-search.test.js`, тести ҳештег дар `e2e/007-search.spec.js`. Барои интихоби «қабул» ва «рад» `RequestButtons.tsx` аз `PeopleDialog.tsx` ҷудо шуд. T12 баъди 010 ва 017.
- 2026-12-25 — аз T12 филтри Reels бо 010 тайёр шуд. Places ва Audio баъди 017.
