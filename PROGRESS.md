# Дар куҷо истодаем

Инсон ё зеҳни сунъӣ корро аз ҳамин файл давом медиҳад. Охирин навсозӣ: 2026-12-26.
Баъди ҳар қисми тайёр танҳо бахши худро нав кунед, дар ҳамон commit.

## Мақсад

Клони Instagram барои имтиҳон. Ду нафар: Муҳаммадҷон ва Ваҳоб. Лоиҳа бояд зудтар кор кунад, ва кори ду нафар набояд conflict диҳад.
Тартиб ва соҳиби ҳар вазифа: `tz/tasks.md`.

## Ҳоло чӣ кор мекунад

- Сервер ва база (001): аккаунт, профил, обуна, пост, лайк, файл, паём. API дар `server/src/routes/`.
- Вуруд, забон ва меню (002): сабти ном бо рамзи Email, вуруд, баромад, меню барои компютер ва телефон, огоҳиномаҳо, Create, More, се забон, навори офлайн. Тавсиф: `specs/auth.md`, `specs/app-shell.md`. Тугма, input ва равзана: `client/src/shared/ui/README.md`.
- Нашр ва лента (004): Create бо буриш ва тартиб, лентаи Following, саҳифаи пост, таҳрир, ҳазф, карусел, плеер. Тавсиф: `specs/posts.md`, `specs/feed.md`.
- Амният ва танзимот (005): Settings, 2FA, барқарорсозии парол, More, чанд ҳисоб, намуди торик, архив, хомӯшкунӣ ва ҳазфи ҳисоб.
- База локалӣ аст: `npm run db:local` дар ҳар компютер ҳамон ҷадвалҳо ва аккаунтҳои `ali`, `vali`, `madina`-ро месозад. Neon (Frankfurt) санҷида шуд ва то охири лоиҳа хомӯш аст.
- Огоҳиномаҳо ва ҷустуҷӯ (007): панел ва саҳифаи Notifications, ҷустуҷӯ дар Explore бо се навишт, таърих, `/tags/[tag]`.
- Stories (008): навор дар Home, сохтан бо Poll, савол, лағжонак, пайванд ва қайд, Close Friends, бойгонӣ ва Highlights дар профил. Тавсиф: `specs/stories.md`.
- Reels (010): плеер бо се бахш, Create Reel бо буриш, садо ва Remix, Watch History. Тавсиф: `specs/reels.md`.
- Business (011): навъи ҳисоб дар Settings, категория ва Contact дар профил, панели омор `/business`. Тавсиф: `specs/business.md`.
- Explore ва тавсияҳо (012): лентаҳои For You, Following ва Favorites, шабакаи Explore бо 18 филтр, тавсияи ҳисобҳо, «Танзими мундариҷа», Hidden Words. Тавсиф: `specs/explore.md`, `specs/feed.md`.
- Direct ва Share (009): чатҳои зинда, дархостҳо, акс, видео, овоз, Reply, emoji, Unsend, Chat Info, фиристодани пост, Story ва профил. Тавсиф: `specs/direct.md`, `specs/sharing.md`.

Дар браузер: сабти ном ё вуруд бо `ali`, `vali`, `madina`, баъд Home бо меню. Бахшҳои насохта «Ҳанӯз тайёр нест» нишон медиҳанд. Бе `SMTP_URL` рамзи Email дар `var/outbox/` аст.

## Муҳаммадҷон · branch `muhammadjon`

- **017** (`changes/017-create-extras/`): дар кор, T1 тайёр (база, китобхонаи оҳангҳои худамон). **Ба Ваҳоб гуфтан:** migration-ҳои нав `20261226100000_create_extras` ва `20261226110000_library_file`: баъди merge `npm run db:local` ва `npx prisma generate`; `Audio.ownerId` ва `mediaId` метавонанд холӣ бошанд.
- **013 ва 014 (2026-12-26):** ҳамаи код навишта шуд, typecheck ва build гузаштанд. **Тестҳо навишта, вале иҷро нашудаанд** (Муҳаммадҷон гуфт, то фармони ӯ тест накунем), пас ин ду вазифа ҳанӯз исбот нестанд. Тавсиф: `specs/{direct,notes,instants,calls}.md`, фарқ аз нақша дар Log-и `changes/{013-direct-extras,014-groups-calls}/plan.md`.
  - Қадами баъдӣ: «утверждаю 013 ва 014» аз Муҳаммадҷон, баъди фармони ӯ тестҳои 017, 013, 014, баъд push.
  - Занг: ҳолаташ дар хотираи сервер аст; байни шабакаҳои гуногун `ICE_SERVERS` ва HTTPS лозим (`docs/database-setup.md`).
  - **Ба Ваҳоб гуфтан:** 013 дар ин ҷо сохта шуд, ӯ онро сар накунад. Migration-ҳои нав `20261226130000_direct_extras` ва `20261226140000_groups_calls`: баъди merge `npm run db:local` ва `npx prisma generate`. `Chat.other` ва `otherId` акнун метавонанд `null` бошанд (гурӯҳ). Дар файлҳои ӯ иваз шуд: `features/direct/` (қариб ҳама), `features/profile/{ProfileHeader.tsx,useProfile.ts}`, `globals.css`, `shared/i18n/{errors,messages}.ts`; сервер `live.js`, `server.js`, `config.js`, `services/{chatRows,conversation,message,chatEvents,share,report,security,accountRemoval,dataExport,media,translation}.js`.
- **Вазифа:** 002 тайёр ва баррасӣ шуд: ҳамаи 46 AC исбот (`changes/002-app-shell-auth/report.md`). Pull Request ба `main` мондааст, матнаш `evidence/pr-body.md`.
- **004 тайёр:** ҳамаи 16 вазифа, исбот `changes/004-posts-feed/evidence.md`. Баррасии мустақил шуд, эродҳои ҷиддӣ ислоҳ шуданд (`report.md`). Мондааст: тасдиқи қоидаи «Аслӣ» аз Муҳаммадҷон ва Pull Request ба `main`. Migration-и нав `20261224210000_post_media`: баъди merge `npm run db:local`. Қисми дуюми 004 вазифаи 017 аст.
- **008 тайёр** (`changes/008-stories-highlights/`): Stories, тамошогар, элементҳо, Close Friends, Archive, Highlights. Тавсиф: `specs/stories.md`, исбот: `evidence.md`. Мондааст: баррасӣ.
- **Қадами баъдӣ:** баррасии 006 ва 008, баъд Pull Request ба `main`.
- **Ба Ваҳоб гуфтан (008):**
  - migration-и нав `20261225030000_stories_highlights`: баъди merge `npm run db:local`.
  - Ҳар рӯйхати Stories танҳо аз `services/storyAccess.js` гузарад (24 соат, Private, Block, Close Friends).
  - Дар файлҳои Ваҳоб иваз шуд: `features/profile/{ProfileHeader,ProfileScreen,useProfile}`, `features/settings/{sections,SettingsSection,messages}`, `features/notifications/`, сервер `services/{accountRemoval,dataExport,restriction,notification,notify,profile}.js`, тестҳо `e2e/people.js`, `005-settings`, `007-notifications`, `integration/005-export`.
  - Тести `[006-AC5]` ислоҳ шуд. Барои тестҳои ҳамзамон `E2E_SLOT=1` ва ғ. (`e2e/slot.js`).
- **Enter ва намуд:** шарҳ бо Enter меравад, матнҳои дароз бо Ctrl+Enter (`e2e/submit.spec.js`); Light/Dark дар 0,4 сония оҳиста иваз мешавад (`shared/theme.ts`). Ба Ваҳоб гуфтан: `ReportDialog.tsx`, `EditProfileDialog.tsx`, `theme.ts` ва `005-settings.spec.js` тағйир ёфтанд.
- **Чанд ҳисоб:** дар «Иваз кардани ҳисоб» акнун аккаунти нав низ сохта мешавад (`SwitchDialog.tsx`, `SignupForm.tsx`).
- **Ба Ваҳоб гуфтан:** дар `client/src/shared/` тағйир ёфт: `api/client.ts` (`endSession`), `api/QueryProvider.tsx`, `api/upload.ts` (нав), `i18n/dates.ts` (`formatAgo`), `i18n/errors.ts`, `ui/dialog.tsx` ва `ui/returnFocus.ts` (фокус баъди бастани равзана); саҳифаи `/tags/[tag]` муваққатӣ аст, онро дар 007 иваз мекунад.
- **006** (`changes/006-likes-comments-saves/`): spec ва ADR-0033 тасдиқ шуданд. Нақша (18 вазифа) бо коди 003 мувофиқ ва аз нав тасдиқ шуд. Ҳамаи 18 вазифа тайёр (Ваҳоб ба тағйири файлҳояш розӣ шуд). Мондааст: баррасӣ. Тавсиф: `specs/interactions.md`. Migration-ҳои нав: `20261224220000_interactions`, `20261224230000_post_restored`.
- **003-и Ваҳоб** ба `muhammadjon` ҳамроҳ шуд (155 тести сервер ва 62 тести Chrome гузашт). Ваҳоб ба тағйири `profileContent.js` ва `e2e/people.js` розӣ шуд, он дар T1 иҷро шуд.
- **Меню** мисли Instagram шуд: иконкаҳои худамон дар `client/src/features/shell/NavIcons.tsx`, скриншот `changes/002-app-shell-auth/evidence/002-AC42-menu.png`.
- **Аватари меню ислоҳ шуд:** акси кушоданашаванда акнун ҳарфи аввалро нишон медиҳад, ҳалқаи фаъол доира аст (`e2e/002-menu-avatar.spec.js`). Ба Ваҳоб гуфтан: `shared/ui/Avatar.tsx` тағйир ёфт.
- **Дизайни мисли Instagram** тайёр: модали пост `interactions/PostDialog.tsx`, менюи «•••» `shared/ui/action-menu.tsx`, тӯри профил `interactions/ProfileGrid.tsx`, филтрҳо `posts/create/FilterStep.tsx` ва `looks.ts`. Тест: `e2e/design.spec.js`, скриншотҳо: `design/evidence/`, фарқҳои боқимонда: `design/differences.md`.
- **Аз Ваҳоб розигӣ пурсидан (дизайн):** `features/profile/ProfileTabs.tsx` ва `e2e/003-profile.spec.js` тағйир ёфтанд. Гуфтан: `shared/ui/dialog.tsx`, `shared/i18n/common.ts`, ва нав `shared/ui/{action-menu,EmojiButton}.tsx`.
- **005-и Ваҳоб** ба `muhammadjon` ҳамроҳ шуд. Ҳисоби хомӯш ё ҳазфшуда акнун дар шарҳ, лайк, бознашр ва захира ҳам пинҳон аст: `notBlocked` (`services/relations.js`) `visibleAccount`-ро дар бар мегирад, тест `006-hidden.test.js`. Менюи More: «Захирашуда» ва «Бойгонӣ» болои бандҳои Ваҳоб.
- **Ба Ваҳоб гуфтан:** T18 ҳоло мумкин аст. Аз AC47 пинҳонкунӣ тайёр, мондааст: ҳангоми ҳазфи ниҳоӣ шарҳ, бознашр, захира, маҷмӯа ва шикоятҳоро нест кардан (`accountRemoval.js`) ва Your Activity.
- **Боркунии саҳифаҳо:** `loading.tsx` дар ҳар саҳифа ва хати боло (`e2e/loading.spec.js`, `specs/app-shell.md`). Ба Ваҳоб гуфтан: саҳифаҳои нави ӯ (Explore, огоҳиҳо, ҳештег) Skeleton-и худро ба `loading.tsx` гузоранд; Home акнун дар `app/(app)/(home)/` аст.
- **Маълумоти санҷишӣ:** `npm run seed` 25 аккаунт бо пост, Reels, Stories, шарҳ, чат ва огоҳинома меорад, `npm run seed:clear` танҳо онро мебардорад (`README.md`, `prisma/mock/`). Нест: нишони тасдиқ, чати нахонда, матн ва муқоваи Reel, чунки дар база майдон надоранд. Ба Ваҳоб гуфтан: `package.json` ду фармони нав дорад.
- **Профил мисли Instagram:** `/accounts/edit` ба ҷои равзана, менюи танзимот, `/archive/stories`, Highlight дар ду қадам, хати боркунӣ `#0095f6`, скролбари умумӣ. Тест: `e2e/profile-page.spec.js`. «Пол» нест, дар база майдон надорад. **Ба Ваҳоб гуфтан:** `features/profile/{ProfileHeader,EditProfile,AvatarMenu,ShareDialog}.tsx` (`EditProfileDialog` ва `PrivacyDialog` нест шуданд), `features/settings/{SettingsShell,MoreItems,sections}`, `shared/ui/{Avatar,dialog,menu,NavProgress}.tsx`, `globals.css`.
- **ТЗ 1.5** (CR-002 – CR-005): 141 функсияи нав, R-142–R-282, нишонаи [v2], дар вазифаҳои 018–041, танҳо баъди MVP. Ҷуфт — Муҳаммадҷон, тоқ — Ваҳоб. Тақсимоти 018–031-ро ҳарду қабул карданд (аз гуфти Муҳаммадҷон), 032–041 тасдиқ мехоҳад. Саволҳои кушода дар `tz/changes/CR-002.md` – `CR-005.md`.
- **Мавқуф:** Swagger.
- **2026-12-26, merge-и `vahob` (009, 010, 011) ба `muhammadjon`:** conflict-ҳо ҳал шуданд. Баъди merge: `npm install`, `npm install --prefix client`, `npx prisma generate` (аввал dev server-ро қатъ кунед), `npm run db:local`.
- **012:** қисми Home-и ман бо 012-и пурраи Ваҳоб иваз шуд (merge 2026-12-26, `specs/explore.md`). `changes/012-home-feed/spec.md` (`draft`) дигар амал намекунад.
- **013:** танҳо сервер (Note, ҷавоб ба Note, `hasReposts`, шумораи тамошо дар API). Экрани Note акнун тайёр аст. Намуди телефон (R-031) **сохта нашудааст**, гарчанде `e2e/013-mobile.spec.js` ва бахши «Телефон» дар `specs/app-shell.md` ҳастанд.
- **Тестҳои браузер баъди merge ҳанӯз сабз нестанд:** аз 346 тест 272-тоаш рафт, камаш 20-тоаш афтод, қисми боқимонда аз камии хотира қатъ шуд. Як сабаби дидашуда: тестҳои пештара тавсияҳои навро дар лента пешбинӣ накардаанд (`article` бисёр мешавад). Боқимонда санҷида нашудааст.
- **2026-12-26, merge-и дуюми `vahob`:** typecheck ва build гузаштанд; `npm test` 511 аз 513, боқимонда timeout-и тестҳои schema (PostgreSQL `DROP DATABASE`-ро суст иҷро мекунад). Тестҳои браузер иҷро нашуданд.
- **Ба Ваҳоб гуфтан:** шумораи тамошо аз `PostView`-и 011 гирифта мешавад (ҳисобкунаки дуюм нест шуд). Migration-и нав `20261225160000_notes_views`. 012 (Home) ва 013-ро ман сар кардаам, пеш аз сар кардани онҳо гап занем.

## Ваҳоб · branch `vahob`

- **Вазифа:** 005 тайёр (T1–T20): 2FA, барқарорсозии парол, Settings, More, чанд ҳисоб, архив, хомӯшкунӣ ва ҳазф. Тавсиф: `specs/settings.md`, `specs/account-security.md`, исбот: `changes/005-security-settings/evidence.md`.
- **2026-12-26, T18-и 005 тайёр:** «Фаъолияти шумо» (`/settings/activity`, дар More низ), ҳазфи ниҳоӣ шарҳ, бознашр, захира, маҷмӯа ва шикоятҳоро мебарад, архиви ZIP онҳоро дорад. Migration нест. **Ба Муҳаммадҷон гуфтан:** дар More як банди нав ҳаст, тестҳое, ки бандҳоро мешуморанд, 8-то мебинанд.
- **007 тайёр** (T1–T11): огоҳиномаҳо, ҷустуҷӯ, таърих, саҳифаи ҳештег, навъҳо дар Settings. Тавсиф: `specs/notifications.md`, `specs/search.md`, исбот: `changes/007-notifications-search/evidence.md`. Аз T12 филтри Reels бо 010 тайёр шуд, ҷой ва аудио баъди 017.
- **`[006-AC5]`** (`e2e/006-likes.spec.js:120`) як вақт ду бор афтод, баъд 9 бор гузашт. Сабабаш ёфт нашудааст.
- **Қадами баъдӣ:** `TOTP_KEY`-ро ба `.env` гузоштан (`docs/database-setup.md`), QR-ро бо телефон санҷидан, баъд баррасии 005 ва 007 ва Pull Request ба `main`. Spec ва plan-и 003 ҳанӯз `draft`-анд, Ваҳоб онҳоро бояд тасдиқ кунад.
- **2026-12-26, merge-и `muhammadjon` (013, 014, 017):** як conflict дар `direct/ChatList.tsx`. Менюи чат («•••» дар сатр) якто монд: `direct/ChatOptions.tsx` бо Pin, Mute, Archive ва «Нест кардани чат», дар дархостҳо танҳо нест кардан. Typecheck гузашт. **Тестҳо баъди merge иҷро нашуданд** (Ваҳоб гуфт), `[009-AC9]` ба менюи нав мувофиқ шуд, вале санҷида нашудааст. Migration-ҳои нав ба базаи Ваҳоб гузашт.
- **009 тайёр** (T1–T17, `changes/009-direct-sharing/`): исбот `evidence.md`. Мондааст: Voice Message-ро бо микрофони воқеӣ санҷидан, баррасӣ, Pull Request.
- **010 ва баъд:** Ваҳоб 2026-12-25 гуфт, ки аз 010 сар карда вазифаҳои Муҳаммадҷонро низ дар branch-и `vahob` мекунад. Spec ва нақшаи 010 (`changes/010-reels/`) тасдиқ шуданд. **Ба Муҳаммадҷон гуфтан:** 010-ро сар накунад.
- **010 тайёр** (T1–T14): плеери Reels, Create Reel, садо, Remix, Watch History, For You. Тавсиф: `specs/reels.md`, исбот: `changes/010-reels/evidence.md`. Мондааст: `[ASSUMPTION]`-ҳои `specs/reels.md`-ро аз назар гузаронидан, баррасӣ, Pull Request.
- **011 тайёр** (T1–T9, `changes/011-business-insights/`): гузариш ба Business ва бозгашт, категория, Contact, панели `/business`, омори ҳар мавод. Тавсиф: `specs/business.md`, исбот: `evidence.md`. Мондааст: баррасӣ, Pull Request.
- **012 тайёр** (T1–T12, `changes/012-explore-recommendations/`): тавсиф `specs/explore.md`, қарорҳо ADR-0040, исбот `evidence.md`. Мондааст: `[ASSUMPTION]`-ҳои spec-ро аз назар гузаронидан, баррасӣ, Pull Request.
- **2026-12-26, кори Муҳаммадҷон (`5384ea2`) ба `vahob` якҷоя шуд.** Барои 012 коди `vahob` асос аст: `FollowText.tsx`, `useSuggestions.ts`, `GET /api/follows/suggestions` ва омехтани тавсияҳо дар Following бардошта шуданд. Аз ӯ гирифта шуд: сервери Notes ва `viewCount`, намуди нави карточка, карусел, видео ва навори Stories. Дар Following тавсия нест (R-007).
  - Аз 013 мондааст: экрани Notes ва намуди телефон (R-031). `e2e/013-*.spec.js` тайёранд, баъди сохтани экран сатри `test.fixme`-ро бардоред. `viewCount`, `hasReposts` ва `note` дар API ҳастанд, дар экран ҳанӯз не.
- **015, эфири зинда** (`changes/015-live-stream/`, `specs/live.md`): код тайёр (T2–T12), дар Chrome бо камераи сохта ва ду ҳисоб кор кард. **Тестҳо навишта нашудаанд** (Ваҳоб гуфт, аввал бе тест), чӣ санҷида нашуд — дар Log-и нақша. Мондааст: `LIVE_MIN_FOLLOWERS=1` дар `.env` барои намоиш, камераи воқеӣ, тестҳо, T13.
- **Ба Муҳаммадҷон гуфтан (015):** розигӣ ба `mediasoup` ва `mediasoup-client` лозим. Баъди merge: `npm install`, `npm install --prefix client`, `npx prisma generate`, `npm run db:local` (migration-и нав `20261226150000_live_streams`).
  - Ҳар рӯйхати нави эфирҳо танҳо аз `services/liveAccess.js` гузарад. Навъҳои нави огоҳинома: `LIVE_STARTED`, `LIVE_INVITE`; корти `LIVE`.
  - Дар файлҳои ӯ иваз шуд: client `stories/{StoryBar.tsx,api.ts}`, `interactions/ArchivePage.tsx`, `app/(app)/create/[kind]/page.tsx`, `shared/i18n/{errors,messages}.ts`; сервер `live.js`, `server.js`, `config.js`, `services/storyBar.js`; `prisma/schema.prisma`, `package.json` (ҳарду).
- **042, тасдиқ бо SMS** (`changes/042-sms-verification/`, ТЗ 1.6, CR-006): код ва тестҳо тайёр. Дар сабти ном як майдони «Рақами телефон ё почта»: рамзи 6-рақама ба почта ё 4-рақама бо Zud SMS. Вуруд бо ном, рақам ё почта, барқарорсозии парол низ бо SMS. SMS-и воқеии якум фиристода шуд. Мондааст: як сабти номи пурра бо рамзи воқеӣ, тасдиқи spec, розигии Муҳаммадҷон.
- **2026-12-26, Instants аз рӯйи промпти Ваҳоб:** панел бо ҳалқаи рангин ва свайп, камера бо интихоби тайёри «Дӯстон», дидан бо нигоҳ доштан (10 сония), имитатсияи скриншот, ҳолатҳо, бойгонӣ аз рӯйи моҳ бо реаксияҳо, экрани як акс бо ҳазф, дайҷест, PWA-manifest. Тавсиф: `specs/instants.md`. Мондааст: R-136 дар ТЗ-ро бо ин мувофиқ кардан (тасдиқи Ваҳоб ва Муҳаммадҷон лозим), санҷиш дар телефони воқеӣ (чароғак, `https`).
- **2026-12-26, заметкаҳо мисли Instagram:** экрани навиштан, мусиқӣ, ҷой, стикер, ранг, 3 оҳанги нави худамон (`client/public/library/{coffee,city,dance}.m4a`). Тавсиф: `specs/notes.md`. **Тестҳо иҷро нашуданд** (Ваҳоб гуфт), дар Chrome дида шуд. `e2e/013-notes.spec.js` мувофиқ шуд, вале санҷида нашудааст.
- **2026-12-26, Home бе табҳо:** «Барои шумо», «Обунаҳо», «Баргузида» аз Home бардошта шуданд (Ваҳоб гуфт), Home ҳамеша For You аст, дигарҳо дар телефон аз «Instagram ⌄», дар компютер бо `/?variant=following|favorites`. Дар ТЗ банди лентаҳо (R-007, R-033, Favorites) ба ин мувофиқ нест, розигии ҳарду лозим. Тестҳои `004-reading`, `012-{home,layout,path}` мувофиқ шуданд, вале **иҷро нашудаанд**.
- **2026-12-26, намуди телефон аз рӯйи суратҳои Ваҳоб:** сари Home («+», «Instagram ⌄», дил), сари профили худ («+», «≡»), панели гирди поён бо 5 банд. Тавсиф: `specs/app-shell.md`. **Ба Муҳаммадҷон гуфтан:** дар файлҳои ӯ иваз шуд `features/shell/{AppShell,NavItem,CreateMenu,MoreMenu}.tsx`, нав `shell/{PhoneBar,Wordmark}.tsx`, `profile/{ProfileHeader,FollowButton}.tsx`, `stories/StoryBar.tsx`, `app/globals.css` (`--nav`), `app/(app)/[username]/page.tsx`, `e2e/{002-shell,profile-page}.spec.js`.
- **2026-12-26, Reels дар компютер мисли Instagram** (Ваҳоб гуфт, `specs/reels.md`): табҳо, тугмаи экрани пурра ва сатри садо аз болои видео рафтанд, муаллиф дар чапи видео. Табҳо дар телефон мондаанд, дар компютер `/reels?tab=following|friends`. R-075 (панели се бахш) ба ин пурра мувофиқ нест, розигии ҳарду лозим. `app/globals.css`: варианти нави `beside`.
- **2026-12-26, Highlights бо тирчаҳо, бе хати scroll:** `stories/Scroller.tsx` (аз `StoryBar.tsx` ҷудо шуд) ҳам дар навори Stories ва ҳам дар профил. **Ба Муҳаммадҷон гуфтан:** `stories/{StoryBar,Highlights}.tsx` ва `e2e/008-keep.spec.js` иваз шуданд.
- **2026-12-26, захира бе папка** (Ваҳоб гуфт): тугмаи папка, маҷмуаҳо ва `/saved/[id]` аз экран бардошта шуданд, база ва API дар ҷояшон. Дар ТЗ банди R-045, R-082 ва R-148 (маҷмуаҳо) ба ин мувофиқ нест, розигии ҳарду лозим. **Ба Муҳаммадҷон гуфтан:** дар файлҳои ӯ `interactions/{SaveButton,SavedPage}.tsx`, `interactions/{api,messages}.ts` иваз шуд, `CollectionDialog.tsx` нест шуд, тестҳо `e2e/006-{saves,layout}.spec.js`.
- **2026-12-26, капсулаи «Паёмҳо» дар компютер** (`direct/MessagesDock.tsx`, `specs/direct.md`): кунҷи рости поён, рӯйхат ва чат бе гузариш ба саҳифаи дигар. **Ба Муҳаммадҷон гуфтан:** `direct/{ChatList,ChatView,NewMessage}.tsx`, `shell/{AppShell,NavIcons}.tsx`, `interactions/ArchivePage.tsx` (табҳо дар телефони 360px берун мебаромаданд) иваз шуданд.
- **2026-12-26, репост аз рӯйи суратҳои Ваҳоб:** бо як пахш, ҳубобча бо аватари худ дар кунҷи акс, экрани фикр (`specs/interactions.md`). Migration нест, API `viewer.repostNote` дорад. Навори Stories аз канори чап (`specs/stories.md`). **Ба Муҳаммадҷон гуфтан:** дар файлҳои ӯ иваз шуд `interactions/{RepostButton,ProfileGrid}.tsx`, `interactions/{api,messages}.ts`, нав `interactions/{RepostBubble,RepostIcon}.tsx`, `posts/{Carousel,PostCard}.tsx`, `posts/api.ts`; сервер `services/{postExtras,repost}.js`; тестҳо `e2e/006-{saves,layout,path}.spec.js`, `integration/006-{likes,reposts}.test.js`.
- **Намуди равшан ва торик:** экранҳои заметка ва Instants акнун намуди интихобшударо мегиранд.
- **Ба Муҳаммадҷон гуфтан (заметкаҳо):** migration-и нав `20261226180000_note_extras`: баъди merge `npm run db:local` ва `npx prisma generate`. Дар файлҳои ӯ иваз шуд: `features/notes/` (ҳама), `app/globals.css`; сервер `services/{note,audio,dataExport}.js`, `controllers/audio.controller.js`, `routes/audio.routes.js`; `prisma/{schema.prisma,seed.sql}`, `e2e/013-notes.spec.js`.
- **Ба Муҳаммадҷон гуфтан (Instants):** migration-ҳои нав `20261226160000_instant_details` ва `20261226170000_instant_reaction`: баъди merge `npm run db:local` ва `npx prisma generate`. `POST /api/instants` акнун ба ҷойи `audience` рӯйхатҳои `friends` ва `close` мегирад. Дар файлҳои ӯ иваз шуд: `features/instants/` (ҳама, `InstantTray.tsx` → `InstantPanel.tsx`), `app/manifest.ts` (нав); сервер `services/instant.js`, `controllers/instant.controller.js`, `routes/instant.routes.js`; `prisma/schema.prisma`; тестҳо `e2e/013-instants.spec.js`, `integration/013-instants.test.js`.
- **Ба Муҳаммадҷон гуфтан (042):** migration-и нав `20261226120000_sms_verification`: баъди merge `npm run db:local` ва `npx prisma generate`.
  - Дар файлҳои ӯ иваз шуд: client `auth/{SignupForm,CodeForm}.tsx`, `auth/{session,signupSchema,messages}.ts`, `shared/i18n/errors.ts`; сервер `services/{signup,challenges,authRules,account,throttle,login}.js`, `config.js`, `server.js`, `utils/logger.js`; `prisma/schema.prisma`, `e2e/api.js`.
  - Ҳисоби бо рақам сохташуда почта надорад: `email` дар `/auth/me` `null` аст. Рамз ба почта танҳо вақте равад, ки `emailVerified` аст. Дар тестҳо майдони якуми сабти ном «Mobile number or email» ном дорад, дар вуруд «Username, phone or email». `e2e/{002-login,002-evidence,002-signup,002-layout}.spec.js` мувофиқ шуданд, `LoginForm.tsx` низ.
- **Ба Муҳаммадҷон гуфтан (012):** `vahob`-ро ба `muhammadjon` гирад ва 012-ро давом надиҳад. Migration-и нав `20261226010000_recommendations`: баъди merge `npm run db:local` ва `npx prisma generate`.
  - Home акнун бо For You кушода мешавад. Тестҳое, ки ба тартиби лента такя мекунанд, `/?variant=following`-ро кушоянд. Дар Home ду `navigation` ҳаст: «Main menu» ва «Feeds».
  - Рӯйхати нави маводи умумӣ танҳо бо `suggested` (`services/recommend.js`), шумораи шарҳ танҳо бо `countedComments` (`services/relations.js`).
  - Дар файлҳои ӯ иваз шуд: client `interactions/{CommentItem,PostDialog,PostMenu}.tsx`, `interactions/{api,hiddenStore,messages,patchPost}.ts`, `HiddenNote.tsx` → `PostNote.tsx`, `AccountPicker.tsx` (нав), `posts/{Feed,PostCard,PostPage}.tsx`, `posts/{api,feedStore}.ts`, `posts/create/{CaptionStep.tsx,createStore.ts,usePublish.ts}`, `shell/{AppShell,Home,NavLink}.tsx`, `stories/{CloseFriends.tsx,ElementEditor.tsx,api.ts}`, `app/(app)/(home)/`; сервер `services/{feed,post,postExtras,comment,relations,closeFriends}.js`, `media/pipeline.js`, `server.js`; `prisma/mock/build.mjs`; тестҳо `e2e/{002-layout,002-shell,004-*,006-*,008-*}.spec.js`.
  - Барои 017: интихоби мавзӯъ дар Create аллакай ҳаст (`explore/TopicPicker.tsx`).
- **Ба Муҳаммадҷон гуфтан (011):** migration-и нав `20261225060000_business_insights`: баъди merge `npm run db:local` ва `npx prisma generate`.
  - Обунаро танҳо бо `services/followLog.js` қабул ё нест кунед, вагарна афзоиши обуначиён нодуруст мешавад.
  - `PostView` акнун тамошои постро ҳам дорад. Таърих танҳо Reel-ро мегирад.
  - Дар файлҳои ӯ иваз шуд: client `posts/{Carousel,VideoPlayer,OwnPostMenu}.tsx`, `posts/useSeen.ts` (нав), `stories/StoryScreen.tsx`, `auth/signupSchema.ts`, `shared/i18n/errors.ts`; сервер `services/{story,authRules}.js`, `routes/post.routes.js`; `prisma/{seed.sql,mock/build.mjs}`.
- **Ба Муҳаммадҷон гуфтан (010):** migration-и нав `20261225050000_reels`: баъди merge `npm run db:local` ва `npx prisma generate`. Ҷадвали `Reel` нест, Reel акнун `Post` бо `kind = REEL` аст.
  - Ҳар рӯйхати нави пост `inFeed` ё `kind`-ро месанҷад. Пайванд ба нашр танҳо бо `postPath(post)`.
  - Дар файлҳои ӯ иваз шуд: client `features/shell/{AppShell,CreateMenu}.tsx`, `interactions/{DoubleTapLike,PostMenu,PostTile,ProfileGrid,RepostButton,SavedPage,SharePost}.tsx`, `interactions/{api,patchPost}.ts`, `posts/{OwnPostMenu,PendingPosts,PostCard,PostPage}.tsx`, `posts/api.ts`, `shared/api/client.ts`, `shared/i18n/{errors,messages,topics}.ts`; сервер `media/`, `services/{access,feed,post,publication,media,save,repost,card}.js`, `server.js`; `prisma/mock/{build,apply}.mjs`; тестҳо `e2e/{people,002-shell.spec,002-evidence.spec}.js`.
  - Барои 011: ҷадвали `PostView`. Барои 017: `Audio.kind` навъи `LIBRARY` мегирад, Draft дар сервер барои пост ҳам мешавад.
- **Ба Муҳаммадҷон гуфтан (009):** migration-и нав `20261225040000_direct`: баъди merge `npm run db:local` ва `npx prisma generate`. Баъд `npm install --prefix client` (`socket.io-client`).
  - Дар файлҳои ӯ иваз шуд: client `features/shell/AppShell.tsx`, `interactions/{SharePost,PostActions,PostMenu,ReportDialog,api}`, `posts/{OwnPostMenu.tsx,api.ts}`, `stories/StoryScreen.tsx`, `shared/ui/EmojiButton.tsx`, `shared/i18n/errors.ts`; сервер `services/{story,report,publication,dataExport}.js`, `media/{validate,probe,optimize,pipeline}.js`, `live.js`, `server.js`; `prisma/mock/{build,apply}.mjs` (`pairKey`); тестҳо `e2e/{002-shell,loading}.spec.js`.
  - Барои 010 ва 015: корти `REEL` ва `LIVE` дар `services/card.js` ва `direct/Cards.tsx`, панели Share дар `direct/SharePanel.tsx`.
- **Ба Муҳаммадҷон гуфтан (007):**
  - migration-и нав `20261225010000_notifications_search`: баъди merge `npm run db:local`.
  - Дар файлҳои ӯ иваз шуд: сервер `services/{like,repost,comment,post,publication}.js`, `auth.controller.js`; client `features/shell/{AppShell,NotificationsPanel}.tsx`, `interactions/ProfileGrid.tsx` (`onOpen`), `app/(app)/{explore,tags}/`; тестҳо `e2e/{posts,002-shell.spec,004-post.spec}.js`.
  - Барои 008 ва 010: огоҳиномаи нав бо `services/notify.js` ва рӯйхати навъҳо, тартибаш дар `specs/notifications.md`.
- **Ба Муҳаммадҷон гуфтан (005):**
  - migration-и нав `20261224171321_security_settings`: баъди merge `npm run db:local`.
  - Ҳар рӯйхати нави одамон ё мавод `visibleAccount`-ро аз `server/src/services/accountState.js` истифода барад, вагарна ҳисоби хомӯш он ҷо мебарояд.
  - Дар файлҳои ӯ иваз шуд: `features/auth/` (вуруди дуқадама), `features/shell/{MoreMenu,AppShell}.tsx`, `app/{layout.tsx,globals.css}` (намуди торик, ранги `link`), `shared/i18n/{dates,errors}.ts`, `posts/{PostCard,Caption}.tsx`, сервер `login.js`, `sessions.js`, `challenges.js`, `throttle.js`, `feed.js`, `like.js`, `publication.js`, `live.js`, тестҳо `e2e/{api,helpers,people}.js`, `e2e/002-login.spec.js`, `playwright.config.js`.
  - Санаро бо `formatDate(date, locale, timeZone)` нишон диҳед, `timeZone` аз `useMe()`.
  - Паём `sender.deleted` дорад: барои 009 матни `t.settings.deletedUser`.
- **Аз 003:** migration `20261224200000_profile_privacy`, `Avatar` бо `mediaId`, хатои `pinLimit`, `services/{access,account,media,message}.js` Block-ро месанҷанд.

## Барои ҳарду муҳим

- Он чи дар сайт сохта мешавад, танҳо дар компютери ҳамон кас мемонад. Барои пайвасти Neon дар охир анбори умумии аксу видео низ лозим аст.
