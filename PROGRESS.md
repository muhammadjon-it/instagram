# Дар куҷо истодаем

Инсон ё зеҳни сунъӣ корро аз ҳамин файл давом медиҳад. Охирин навсозӣ: 2026-12-24.
Баъди ҳар қисми тайёр танҳо бахши худро нав кунед, дар ҳамон commit.

## Мақсад

Клони Instagram барои имтиҳон. Ду нафар: Муҳаммадҷон ва Ваҳоб. Лоиҳа бояд зудтар кор кунад, ва кори ду нафар набояд conflict диҳад.
Тартиб ва соҳиби ҳар вазифа: `tz/tasks.md`.

## Ҳоло чӣ кор мекунад

- Сервер ва база (001): аккаунт, профил, обуна, пост, лайк, файл, паём. API дар `server/src/routes/`.
- Вуруд, забон ва меню (002): сабти ном бо рамзи Email, вуруд, баромад, меню барои компютер ва телефон, огоҳиномаҳо, Create, More, се забон, навори офлайн. Тавсиф: `specs/auth.md`, `specs/app-shell.md`. Тугма, input ва равзана: `client/src/shared/ui/README.md`.
- Нашр ва лента (004): Create бо буриш ва тартиб, лентаи Following, саҳифаи пост, таҳрир, ҳазф, карусел, плеер. Тавсиф: `specs/posts.md`, `specs/feed.md`.
- База локалӣ аст: `npm run db:local` дар ҳар компютер ҳамон ҷадвалҳо ва аккаунтҳои `ali`, `vali`, `madina`-ро месозад. Neon (Frankfurt) санҷида шуд ва то охири лоиҳа хомӯш аст.

Дар браузер: сабти ном ё вуруд бо `ali`, `vali`, `madina`, баъд Home бо меню. Бахшҳои насохта «Ҳанӯз тайёр нест» нишон медиҳанд. Бе `SMTP_URL` рамзи Email дар `var/outbox/` аст.

## Муҳаммадҷон · branch `muhammadjon`

- **Вазифа:** 002 тайёр ва баррасӣ шуд: ҳамаи 46 AC исбот (`changes/002-app-shell-auth/report.md`). Pull Request ба `main` мондааст, матнаш `evidence/pr-body.md`.
- **004 тайёр:** ҳамаи 16 вазифа, исбот `changes/004-posts-feed/evidence.md`. Баррасии мустақил шуд, эродҳои ҷиддӣ ислоҳ шуданд (`report.md`). Мондааст: тасдиқи қоидаи «Аслӣ» аз Муҳаммадҷон ва Pull Request ба `main`. Migration-и нав `20261224210000_post_media`: баъди merge `npm run db:local`. Қисми дуюми 004 вазифаи 017 аст.
- **Қадами баъдӣ:** 006-T16 баъди розигии Ваҳоб, баъд баррасии 006 ва spec-и 017.
- **Аз Ваҳоб пурсидан:** иҷозати тағйири `profileContent.js` барои 006-T2. Бе он шабакаи профил шумораи пинҳонкардаи лайкҳоро нишон медиҳад.
- **Ба Ваҳоб гуфтан:** дар `client/src/shared/` тағйир ёфт: `api/client.ts` (`endSession`), `api/QueryProvider.tsx`, `api/upload.ts` (нав), `i18n/dates.ts` (`formatAgo`), `i18n/errors.ts`, `ui/dialog.tsx` ва `ui/returnFocus.ts` (фокус баъди бастани равзана); саҳифаи `/tags/[tag]` муваққатӣ аст, онро дар 007 иваз мекунад.
- **006** (`changes/006-likes-comments-saves/`): spec ва ADR-0033 тасдиқ шуданд. Нақша (18 вазифа) бо коди 003 мувофиқ ва аз нав тасдиқ шуд. T1–T15, T17 ва T18 тайёр. Мондааст: T16 (профил) ва як қадами T2, ҳарду бо розигии Ваҳоб, баъд баррасӣ. Тавсиф: `specs/interactions.md`. Migration-ҳои нав: `20261224220000_interactions`, `20261224230000_post_restored`.
- **003-и Ваҳоб** ба `muhammadjon` ҳамроҳ шуд (155 тести сервер ва 62 тести Chrome гузашт). Ваҳоб ба тағйири `profileContent.js` ва `e2e/people.js` розӣ шуд, он дар T1 иҷро шуд.
- **Меню** мисли Instagram шуд: иконкаҳои худамон дар `client/src/features/shell/NavIcons.tsx`, скриншот `changes/002-app-shell-auth/evidence/002-AC42-menu.png`.
- **Аватари меню ислоҳ шуд:** акси кушоданашаванда акнун ҳарфи аввалро нишон медиҳад, ҳалқаи фаъол доира аст (`e2e/002-menu-avatar.spec.js`). Ба Ваҳоб гуфтан: `shared/ui/Avatar.tsx` тағйир ёфт.
- **Дизайни мисли Instagram** тайёр: модали пост `interactions/PostDialog.tsx`, менюи «•••» `shared/ui/action-menu.tsx`, тӯри профил `interactions/ProfileGrid.tsx`, филтрҳо `posts/create/FilterStep.tsx` ва `looks.ts`. Тест: `e2e/design.spec.js`, скриншотҳо: `design/evidence/`, фарқҳои боқимонда: `design/differences.md`.
- **Аз Ваҳоб розигӣ пурсидан (дизайн):** `features/profile/ProfileTabs.tsx` ва `e2e/003-profile.spec.js` тағйир ёфтанд. Гуфтан: `shared/ui/dialog.tsx`, `shared/i18n/common.ts`, ва нав `shared/ui/{action-menu,EmojiButton}.tsx`.
- **Мавқуф:** Swagger.

## Ваҳоб · branch `vahob`

- **Вазифа:** 003 — код ва санҷишҳо тайёранд, дар branch-и `vahob` аст. Тавсиф: `specs/profile-follow-privacy.md`, исбот: `changes/003-profile-follow-privacy/evidence.md`.
- **Қадами баъдӣ:** Ваҳоб spec ва plan-и 003-ро мехонад ва тасдиқ мекунад, баъд баррасӣ ва 005.
- **Ба Муҳаммадҷон гуфтан:** migration-и нав `20261224200000_profile_privacy` (баъди merge `npm run db:local`), `Avatar` акнун `mediaId` дорад, рамзи хатои `pinLimit` илова шуд, `services/{access,account,media,message}.js` Block-ро месанҷанд.
- **Дар `features/shell/AppShell.tsx` иваз шуд (Муҳаммадҷон хабар дорад):** панели рост танҳо дар Home, профил то 1064px, акси профил дар меню.
- **Барои 009 ҳаст:** канали зинда `server/src/live.js` (Socket.IO).

## Барои ҳарду муҳим

- Он чи дар сайт сохта мешавад, танҳо дар компютери ҳамон кас мемонад. Барои пайвасти Neon дар охир анбори умумии аксу видео низ лозим аст.
