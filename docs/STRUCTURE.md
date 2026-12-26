# Структураи лоиҳа

Технологияҳои ҳатмӣ ва қоидаи иловаи чизи нав: `docs/TECHNOLOGIES.md`.

```
client/                     Next.js, TypeScript (.tsx, .ts)
  server.mjs                сервери веб: /api ба API, боқимонда ба Next.js
  src/app/(guest), (app)    саҳифаҳои меҳмон ва дохилӣ; (app) сессияро худаш месанҷад
  src/app/                  саҳифаҳо (файли кӯтоҳ, танҳо компонентро аз features мегирад)
  src/features/<ном>/       коди ҳар қисм: компонентҳо, дархостҳо, messages.ts
  src/shared/               муштарак: ui, api, i18n
server/                     Express.js, JavaScript
  src/server.js             серверро оғоз мекунад
  src/app.js                Express ва тартиби middleware-ҳо
  src/routes/               суроғаҳо: <ном>.routes.js; ҳама дар index.js пайваст мешаванд
  src/controllers/          <ном>.controller.js: дархостро мегирад, service-ро мехонад, ҷавоб медиҳад
  src/middleware/           санҷиши вуруд, JSON, такрори дархост, хатоҳо
  src/services/             қоидаҳо ва кор бо база
  src/media, db, utils      файлҳо, пайвасти база, хатоҳо ва log
  tests/                    санҷишҳо
prisma/                     база (муштарак)
```

Роҳи дархост: `routes` → `middleware` → `controllers` → `services` → база.

Номи қисм дар ҳама ҷо якхела аст: `client/src/features/search`, `server/src/routes/search.routes.js`, `server/src/controllers/search.controller.js`, `server/src/services/search.js`.

## Папкаҳои Муҳаммадҷон

| Папка          | Вазифа | Чӣ ҳаст                                    | API                                                                                                      | Саҳифаҳо                                               |
| -------------- | ------ | ------------------------------------------ | -------------------------------------------------------------------------------------------------------- | ------------------------------------------------------ |
| `auth`         | 002    | вуруд, сабти ном, сессия                   | `/api/auth`                                                                                              | `login, signup`                                        |
| `posts`        | 004    | Create, карточкаи пост, лентаи Following   | `/api/posts, /api/feed`                                                                                  | `p/[id], create`                                       |
| `interactions` | 006    | лайк, шарҳ, захира, бознашр                | `/api/likes, /api/comments, /api/saves, /api/collections, /api/reposts, /api/reports, /api/hidden-posts` | `saved, archive`                                       |
| `stories`      | 008    | Stories, Archive, Highlights               | `/api/stories, /api/highlights, /api/close-friends`                                                      | `stories`                                              |
| `notes`        | R-115  | Note дар профил ва Messages                | `/api/notes`                                                                                             | `(дар direct ва профил)`                               |
| `reels`        | 010    | плеер, Create Reel, садо, таърихи тамошо   | `/api/reels, /api/audio`                                                                                 | `reels, audio, saved/audio`                            |
| `explore`      | 012    | Explore, тавсияҳо, Favorites, Hidden Words | `/api/explore, /api/recommendations, /api/favorites, /api/hidden-words`                                  | `explore, explore/people, about, help, privacy, terms` |
| `groups`       | 014    | чатҳои гурӯҳӣ                              | `/api/groups`                                                                                            | `(дар дохили direct)`                                  |
| `instants`     | R-136  | Instants: камера, як бор дидан, бойгонӣ    | `/api/instants`                                                                                          | `archive/instants`                                     |
| `live`         | 015    | эфири зинда, меҳмонон, сабт                | `/api/live`                                                                                              | `live`, `create/live`, `archive/live`                  |
| `calls`        | 014    | занги аудио ва видео                       | `/api/calls`                                                                                             | `calls`                                                |

## Папкаҳои Ваҳоб

| Папка                          | Вазифа   | Чӣ ҳаст                        | API                                              | Саҳифаҳо               |
| ------------------------------ | -------- | ------------------------------ | ------------------------------------------------ | ---------------------- |
| `profile`                      | 003      | профил, обуна, махфият, Block  | `/api/profiles, /api/follows, /api/blocks`       | `[username]`           |
| `settings`                     | 005      | танзимот, 2FA, парол, More     | `/api/settings, /api/security`                   | `settings`             |
| `notifications`                | 007      | огоҳиномаҳо                    | `/api/notifications`                             | `notifications`        |
| `search`                       | 007      | ҷустуҷӯ, ҳештег, ҷой           | `/api/search`                                    | `search, tags, places` |
| `direct`                       | 009, 013 | чатҳо, паёмҳо, Share, Instants | `/api/conversations, /api/messages, /api/shares` | `direct`               |
| `business`                     | 011      | Business ва омор               | `/api/business, /api/insights`                   | `business`             |
| `live` (дар 015 сохта мешавад) | 015      | прямой эфир                    | `/api/live`                                      | `live/[id]`            |

## Муштарак — пеш аз тағйир хабар диҳед

`client/src/shared/`, `client/src/app/layout.tsx`, `client/src/app/globals.css`, `client/src/app/page.tsx`, `server/src/{app,server,config}.js`, `server/src/live.js` (канали зинда, `/api/socket`), `server/src/mail/`, `client/src/features/shell/` (меню), `server/src/routes/index.js`, `server/src/{middleware,media,db,utils}/`, `prisma/`, `package.json`.

## Чӣ тавр кор кунем

1. Танҳо дар папкаҳо ва файлҳои қисми худ нависед. Агар аз папкаи шарик чизе лозим бошад, аз ӯ пурсед, худатон таҳрир накунед.
2. Қисми нав дар сервер се файл ва як сатр аст:
   ```js
   // controllers/search.controller.js
   export const search = async ({ db, actorId, query }) =>
     ok(await createSearchService(db).find(query.q, actorId));

   // routes/search.routes.js
   export const searchRoutes = Router();
   searchRoutes.get("/", handle(search));

   // routes/index.js, поёни requireAuth ва readJson
   apiRoutes.use("/search", searchRoutes);
   ```
   `actorId` ID-и корбари воридшуда аст. Онро ҳеҷ гоҳ аз `body` нагиред. Танҳо route-и бе вуруд болои `requireAuth` меистад.
3. Агар route барои қисми шумо аллакай бошад (масалан `profile`, `follow`), ҳамон файлро давом диҳед, нусха насозед.
4. Матнҳо дар `messages.ts`-и худатон, ба ҳар се забон. Дар компонент: `const t = useT(); t.profile.title`. Санаҳо: `formatDate(date, locale)`. Рамзи нави хатои серверро ба `shared/i18n/errors.ts` илова кунед, вагарна тест хато медиҳад.

## Оғоз

```
npm install
npm install --prefix client
npm run dev:server    # http://localhost:4000/health
npm run dev:client    # http://localhost:3000
```
