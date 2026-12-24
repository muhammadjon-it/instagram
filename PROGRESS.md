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
- **004 тайёр:** ҳамаи 16 вазифа, исбот `changes/004-posts-feed/evidence.md`. Баррасии мустақил (`/aw:verify`) ва Pull Request ба `main` мондааст. Migration-и нав `20261224210000_post_media`: баъди merge `npm run db:local`. Қисми дуюми 004 вазифаи 017 аст.
- **Қадами баъдӣ:** баррасии 004, баъд 006 аз T1.
- **Ба Ваҳоб гуфтан:** дар `client/src/shared/` тағйир ёфт: `api/client.ts` (`endSession`), `api/QueryProvider.tsx`, `api/upload.ts` (нав), `i18n/dates.ts` (`formatAgo`), `i18n/errors.ts`; саҳифаи `/tags/[tag]` муваққатӣ аст, онро дар 007 иваз мекунад.
- **006** (`changes/006-likes-comments-saves/`): spec ва ADR-0033 тасдиқ шуданд. Нақша (18 вазифа) бо коди 003 мувофиқ ва аз нав тасдиқ шуд. Код баъди баррасии 004.
- **003-и Ваҳоб** ба `muhammadjon` ҳамроҳ шуд (155 тести сервер ва 62 тести Chrome гузашт). Ваҳоб ба тағйири `profileContent.js` ва `e2e/people.js` розӣ шуд, он дар T1 иҷро шуд.
- **Меню** мисли Instagram шуд: иконкаҳои худамон дар `client/src/features/shell/NavIcons.tsx`, скриншот `changes/002-app-shell-auth/evidence/002-AC42-menu.png`.
- **Аватари меню ислоҳ шуд:** акси кушоданашаванда акнун ҳарфи аввалро нишон медиҳад, ҳалқаи фаъол доира аст (`e2e/002-menu-avatar.spec.js`). Ба Ваҳоб гуфтан: `shared/ui/Avatar.tsx` тағйир ёфт.
- **Мавқуф:** Swagger.

## Ваҳоб · branch `vahob`

- **Вазифа:** 003 — код ва санҷишҳо тайёранд, дар branch-и `vahob` аст. Тавсиф: `specs/profile-follow-privacy.md`, исбот: `changes/003-profile-follow-privacy/evidence.md`.
- **Қадами баъдӣ:** 005, вазифаи T1. Spec ва plan-и 003 ҳанӯз `draft`-анд, Ваҳоб онҳоро бояд тасдиқ кунад.
- **005** (`changes/005-security-settings/`): spec, plan ва се чизи нав (TOTP, `TOTP_KEY`, ZIP) тасдиқ шуданд, код нест. Пеш аз T1 ба Муҳаммадҷон рӯйхати файлҳои plan-ро нишон диҳед.
- **Ба Муҳаммадҷон гуфтан:** migration-и нав `20261224200000_profile_privacy` (баъди merge `npm run db:local`), `Avatar` акнун `mediaId` дорад, рамзи хатои `pinLimit` илова шуд, `services/{access,account,media,message}.js` Block-ро месанҷанд.
- **Дар `features/shell/AppShell.tsx` иваз шуд (Муҳаммадҷон хабар дорад):** панели рост танҳо дар Home, профил то 1064px, акси профил дар меню.
- **Барои 009 ҳаст:** канали зинда `server/src/live.js` (Socket.IO).

## Барои ҳарду муҳим

- Он чи дар сайт сохта мешавад, танҳо дар компютери ҳамон кас мемонад. Барои пайвасти Neon дар охир анбори умумии аксу видео низ лозим аст.
