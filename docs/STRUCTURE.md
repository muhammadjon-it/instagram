# Структураи лоиҳа

Технологияҳои ҳатмӣ ва қоидаи иловаи чизи нав: `docs/TECHNOLOGIES.md`.

```
client/                     Next.js, TypeScript (.tsx, .ts)
  src/app/                  саҳифаҳо (файли кӯтоҳ, танҳо компонентро аз features мегирад)
  src/features/<ном>/       коди ҳар қисм: компонентҳо, дархостҳо, messages.ts
  src/shared/               муштарак: ui, api, i18n
server/                     Express.js, JavaScript
  src/modules/<ном>/        routes.js ва service-ҳои ҳар қисм
  src/services, media, ...  асоси вазифаи 001 (муштарак)
  tests/<ном>/              санҷишҳои ҳар қисм
prisma/                     база (муштарак)
```

Номи папка дар ҳар се ҷо якхела аст: `client/src/features/profile`, `server/src/modules/profile`, `server/tests/profile`.

## Папкаҳои Муҳаммадҷон

| Папка | Вазифа | Чӣ ҳаст | API | Саҳифаҳо |
|---|---|---|---|---|
| `auth` | 002 | вуруд, сабти ном, сессия | `/api/auth` | `login, signup` |
| `posts` | 004 | Create, карточкаи пост, лентаи Following | `/api/posts, /api/feed, /api/audio` | `p/[id], create` |
| `interactions` | 006 | лайк, шарҳ, захира, бознашр | `/api/likes, /api/comments, /api/saves, /api/reposts` | `saved` |
| `stories` | 008 | Stories, Archive, Highlights | `/api/stories, /api/highlights` | `stories` |
| `reels` | 010 | плеер ва Create Reel | `/api/reels` | `reels` |
| `explore` | 012 | Explore, For You, тавсияҳо | `/api/explore, /api/recommendations` | `explore` |
| `groups` | 014 | чатҳои гурӯҳӣ | `/api/groups` | `(дар дохили direct)` |
| `calls` | 014 | занги аудио ва видео | `/api/calls` | `calls` |

## Папкаҳои Ваҳоб

| Папка | Вазифа | Чӣ ҳаст | API | Саҳифаҳо |
|---|---|---|---|---|
| `profile` | 003 | профил, обуна, махфият, Block | `/api/profiles, /api/follows, /api/blocks` | `[username]` |
| `settings` | 005 | танзимот, 2FA, парол, More | `/api/settings, /api/security` | `settings` |
| `notifications` | 007 | огоҳиномаҳо | `/api/notifications` | `notifications` |
| `search` | 007 | ҷустуҷӯ, ҳештег, ҷой | `/api/search` | `search, tags, places` |
| `direct` | 009, 013 | чатҳо, паёмҳо, Share, Instants | `/api/conversations, /api/messages` | `direct` |
| `business` | 011 | Business ва омор | `/api/business, /api/insights` | `business` |
| `live` (дар 015 сохта мешавад) | 015 | прямой эфир | `/api/live` | `live/[id]` |

## Муштарак — пеш аз тағйир хабар диҳед

`client/src/shared/`, `client/src/app/layout.tsx`, `client/src/app/globals.css`, `client/src/app/page.tsx`, `server/src/` берун аз `modules/`, `prisma/`, `package.json`.

## Чӣ тавр кор кунем

1. Танҳо дар папкаҳои худ нависед. Агар аз папкаи шарик чизе лозим бошад, аз ӯ пурсед, худатон таҳрир накунед.
2. Route-и нав дар `routes.js`-и модули худ илова мешавад. `app.js` ва `modules/index.js`-ро тағйир додан лозим нест:
   ```js
   export const routes = [
     { method: 'GET', path: '/api/search', handler: async ({ db, actorId, query }) => ({ statusCode: 200, body: [] }) },
   ];
   ```
   `actorId` ID-и корбари воридшуда аст. Онро ҳеҷ гоҳ аз `body` нагиред. Route-и бе вуруд `public: true` мехоҳад.
3. Route-ҳои 001 дар `server/src/http/routes.js` ҳастанд. Route-и модул пеш аз онҳо кор мекунад, пас метавонед онро дар модули худ аз нав нависед.
4. Матнҳо дар `messages.ts`-и худатон, ба ҳар се забон.

## Оғоз

```
npm install
npm install --prefix client
npm run dev:server    # http://localhost:4000/health
npm run dev:client    # http://localhost:3000
```
