# 004 — Нашри пост ва лента (бо 002 ва 003)

## Чӣ ҳаст
- **004:** Create (то 20 акс ё видео, тартиб, буриш, тавсиф, боргузорӣ бо фоиз ва Retry), лентаи Following, саҳифаи пост, таҳрир, ҳазф, карусел, плеер.
- **002** (саҳифаҳо, меню, забон) ва **003** (профил, обуна, махфият) низ дар ҳамин PR ҳастанд, зеро онҳо ҳанӯз дар `main` набуданд ва 004 аз онҳо истифода мебарад.

Тавсиф: `specs/posts.md`, `specs/feed.md`. Исботи ҳар шарт: `changes/004-posts-feed/evidence.md`, `changes/002-app-shell-auth/report.md`, `changes/003-profile-follow-privacy/evidence.md`.

## Ваҳоб, пеш аз қабул
1. `git fetch`, `git switch muhammadjon`, `git pull`.
2. `npm install`, `npm install --prefix client`, `npm run db:local` (migration-и нав `20261224210000_post_media`).
3. Дар ду терминал: `npm run dev:server` ва `npm run dev:client`, баъд http://localhost:3000.
4. Бо `ali` дароед, Create → Post, 2 акс интихоб ва нашр кунед. Бо `vali` ба `ali` обуна шавед: пост дар Home мебарояд.
5. Дар пости худ аз менюи се нуқта тавсифро таҳрир ва баъд постро ҳазф кунед.

## Дар папкаҳои муштарак ва шумо чӣ тағйир ёфт
- `client/src/shared/`: `api/client.ts`, `api/QueryProvider.tsx`, `api/upload.ts` (нав), `i18n/dates.ts`, `i18n/errors.ts`, `ui/Avatar.tsx`.
- `server/src/services/profileContent.js` ва `e2e/people.js`: бо розигии шумо, барои тартиби нави файлҳо.
- `/tags/[tag]` саҳифаи муваққатӣ аст, шумо онро дар 007 иваз мекунед.

## Санҷиш
- `npm test`: 185 тест гузашт. Typecheck ва build гузаштанд.
- Chrome: дар як навбат 98 тест гузашт, 6 тест танҳо барои скриншот аст ва гузаронида нашуд. 2 тести 002 (AC39, AC6) аз рӯи вақт афтоданд ва дар такрор 3 бор аз 3 гузаштанд.
- Дар Safari ва iPhone санҷида нашудааст. Баррасии мустақили 004 анҷом шуд: `changes/004-posts-feed/report.md`. Тасдиқи 003 аз тарафи Ваҳоб ҳанӯз нашудааст.

🤖 Generated with [Claude Code](https://claude.com/claude-code)
