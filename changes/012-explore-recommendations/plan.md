---
status: approved
change: "012"
spec: changes/012-explore-recommendations/spec.md
created: 2026-12-26
---

# 012 — Нақшаи иҷро (Explore ва тавсияҳо)

## Approach

Аввал ҷадвалҳо ва як қоидаи умумии «чӣ тавсия шуданаш мумкин аст» бо холу машҳурӣ, баъд се рӯйхат аз ҳамон қоида: Home, Explore ва аккаунтҳо. Баъд Hidden Words, ки аз дигарҳо ҷудо аст, ва дар охир экранҳо. Хол ва тартиб нигоҳ дошта намешаванд, ҳар дафъа аз худи амалҳо ҳисоб мешаванд (ADR-0038). Ҳар вазифа аз тести сурхи `[012-ACn]` сар мешавад.

## Decisions

- D1 — Migration `20261226010000_recommendations`: `Favorite` (`ownerId`, `targetId`, `createdAt`), `HiddenWord` (`ownerId`, `word`), `Account.tasteSince`, `Comment.hidden`, `Message.flagged`. Ҳеҷ чиз нест ё иваз намешавад.
- D2 — `services/recommend.js`, ягона ҷойи ду қоида. `suggested(viewerId)` аз `reelFeed.js` ба ин ҷо мегузарад ва барои пост ва Reel кор мекунад: `PUBLISHED`, муаллифи Public ва фаъол, на худам, бе Block, Mute, Hide, Don't suggest ва `NOT_INTERESTED`, Remix танҳо бо асли кушода. Home, Explore ва Reels танҳо аз ҳамин мегиранд (AC31, AC40).
- D3 — Рӯйхати тайёри ID-ҳо дар хотираи сервер 30 дақиқа, ҳамон `createReelLists`, ки ба `services/rankedLists.js` мегузарад ва барои ҳар се истифода мешавад. Калид: ҳисоб ва филтр. Ҳуқуқ барои ҳар саҳифа аз нав санҷида мешавад. Reset рӯйхатҳои ҳисобро пок мекунад.
- D4 — `interest.js`: ҳар амал шарти `createdAt >= tasteSince` мегирад. Барои ҳамин такрори мубодила ва интихоби нави Interested вақти сатрро нав мекунад (`ShareMark`, `PostPreference`). Тамошо барои Reel ва пости як видео ҳисоб мешавад.
- D5 — Машҳурӣ дар `services/trending.js`, як SQL: `(ҳама + 3 × соати охир) / (соат + 2)^1.5`, дар ин ҷо «ҳама» = лайк + 2 × шарҳ + 3 × мубодила + 3 × захира + 0,2 × тамошо. Амали муаллиф ҳисоб намешавад. Вақт аз `now` меояд, то тест онро идора кунад. Номзадҳо: 2000 нашри навтарин, рӯйхат то 500.
- D6 — Тартибҳо: For You ва Reels дар Explore: нодида → хол → машҳурӣ → навтар. Trending ва категория: машҳурӣ → навтар. Агар ҳисоб ягон холи мавзӯъ надошта бошад (нав ё баъди Reset), рӯйхат навбат ба навбат аз ҳар мавзӯъ якторо мегирад.
- D7 — Home: `GET /api/feed?variant=for-you|following|favorites`. Бе `variant` ҳамон Following мемонад, то API-и кӯҳна вайрон нашавад. For You аз ду қисм як рӯйхат месозад (D3): нодидаи обунаҳо ва нашри худӣ то 24 соат, баъд `suggested` бо `inFeed`. Бознашркунандаро барои ҳар саҳифа аз нав мехонем, пас бекор кардани он дарҳол дида мешавад.
- D8 — `Favorite` бо обуна зич аст: илова танҳо барои обунаи `ACCEPTED`, ва `followLog.dropFollows` ҳангоми қатъи обуна онро нест мекунад. Ҳамаи ҷойҳои қатъ (Unfollow, Block, ҳазф) аллакай аз он мегузаранд.
- D9 — Аккаунтҳо: `services/suggestions.js`, як SQL бо тартиби AC14. Дӯстони умумии профили Private, ки корбар обунаи он нест, на ба тартиб таъсир мекунанд ва на дар ҷавоб ҳастанд.
- D10 — Hidden Words: як функсияи JS `hasHiddenWord(words, text)` бо `\p{L}\p{N}`, то ҳарфҳои тоҷикӣ ва русӣ дуруст кор кунанд. Натиҷа дар `Comment.hidden` ва `Message.flagged` сабт мешавад: ҳангоми навиштан, таҳрири паём ва тағйири рӯйхат (ҳамаи шарҳҳои зери маводи соҳиб ва паёмҳои ба ӯ омада, дар як транзаксия).
- D11 — Шарти `hidden` ба `relations.js` (`countedComments`) ва `comment.js` (`listed`, ҷавобҳо) илова мешавад, пас рӯйхат ва шумора якхела мемонанд. Огоҳинома барои шарҳи пинҳон дода намешавад.
- D12 — Папка дар `chatRows.js`: `REQUESTS` бо паёми `flagged` → `HIDDEN`. Суроға `/direct/requests/hidden`, пайванд аз саҳифаи дархостҳо. `CHATS` иваз намешавад.
- D13 — Интихоби мавзӯъ аз Create Reel ба компоненти умумӣ `TopicPicker` мебарояд ва дар қадами тавсифи пост низ меистад. `POST /api/posts` майдони `topics` мегирад.
- D14 — Акси пешнамоиш барои видеои пост: ҳамон `Media.posterKey` ва навбати коркард, ки барои Reel ҳаст. Видеоҳои кӯҳна баъди корҳои нав худкор мегиранд.
- D15 — Браузер: калиди лента `["feed", variant]`, Explore `["explore", filter]`. `patchPost` ҳамаро бо як тағйир нав мекунад. Ҷойи хондан барои ҳар рӯйхат алоҳида аст (`feedStore.ts`). Паёми «Баргардонидан»-и Reels (`useNote`) барои пост низ истифода мешавад.
- D16 — Шабака CSS Grid: ҳар нӯҳ мавод чор сатр, яктои калон навбат ба навбат дар чап ва рост. Сервер маводи калонро бо `large` нишон медиҳад. Дар охири рӯйхат, агар мавод аз се кам бошад, калон нест.
- D17 — ADR-0040: рӯйхатҳои тавсия, Reset бо вақт, натиҷаи Hidden Words дар худи сатр.

## Contracts

- `GET /api/feed?variant=&cursor=` → `{ posts, nextCursor, topCursor }`, пост дар For You `repostedBy: { username, note, count } | null` дорад. `GET /api/feed/new?variant=&after=`.
- `GET /api/explore?filter=for-you|trending|reels|<TOPIC>&cursor=` → `{ posts: (Post & { large })[], nextCursor }`, 18 мавод.
- `GET /api/recommendations/accounts?cursor=` → `{ accounts: { id, username, displayName, avatarMediaId, followStatus, reason: { kind: MUTUAL | FOLLOWS_YOU | FOR_YOU, usernames, count } }[], nextCursor }`.
- `GET /api/recommendations/preferences?list=interested|not-interested|hidden|accounts&cursor=`, `POST /api/recommendations/reset`.
- `GET /api/favorites?list=members|suggested&q=&cursor=`, `PUT`, `DELETE /api/favorites/:accountId`.
- `GET /api/hidden-words`, `POST /api/hidden-words { words }`, `DELETE /api/hidden-words/:id`.
- `GET /api/conversations?folder=hidden`, ҷавоби `requests` майдони `hiddenCount` мегирад.
- `POST /api/posts { …, topics? }`. Ҳар пост `author.followStatus` дорад, шарҳ барои соҳиб `hidden`.
- Мавҷуда: `/api/posts/:id/preference`, `/api/profiles/:id/suggestions`, `/api/hidden-posts/:id`.

## Files

| Кӣ            | Файл                                                                                                                                                                                                                                                                                   | Чаро                                   |
| ------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------- |
| Нав           | `server/src/services/{recommend,rankedLists,trending,explore,suggestions,favorite,hiddenWords}.js` ва route/controller-ҳо, `client/src/features/explore/`, `client/src/app/(app)/explore/people/`, `client/src/app/(info)/`                                                            | кори асосӣ                             |
| 004, 006, 010 | `services/{feed,interest,reelFeed,preference,shareMark,post,postExtras,relations,comment}.js`, `media/pipeline.js`, `features/posts/{Feed,PostCard,api,feedStore}`, `features/posts/create/`, `features/interactions/{PostMenu,PostDialog,patchPost}`, `features/reels/{api,ReelNote}` | лента, хол, меню, мавзӯъ               |
| 002           | `features/shell/{AppShell,Home}.tsx`                                                                                                                                                                                                                                                   | панели рост, лентаи холӣ               |
| 003, 005      | `services/{followLog,accountRemoval,dataExport}.js`, `features/settings/{sections,SettingsSection,messages}`                                                                                                                                                                           | Favorites, ҳазф, Settings              |
| 007, 009      | `features/search/SearchPage.tsx`, `services/{chatRows,conversation,message}.js`, `features/direct/{ChatList,api,live}`                                                                                                                                                                 | шабака зери ҷустуҷӯ, дархостҳои пинҳон |
| Муштарак      | `prisma/{schema.prisma,seed.sql,mock/build.mjs}`, `shared/i18n/`, `docs/STRUCTURE.md`                                                                                                                                                                                                  | ҷадвалҳо, мавзӯъ дар маълумоти санҷишӣ |

## Tasks

- [x] T1 — Migration, `recommend.js`, `rankedLists.js`, ADR-0040; Reels ба қоидаи умумӣ мегузарад · AC: 012-AC31, 012-AC40, 012-AC42 · files: prisma/, server/src/services/{recommend,rankedLists,reelFeed}.js, server/tests/integration/012-{schema,privacy}.test.js
- [x] T2 — Хол бо `tasteSince`, тамошои видео, машҳурӣ ва оғози корбари нав · AC: 012-AC25–AC28, 012-AC32, 012-AC35 · files: server/src/services/{interest,trending,shareMark,preference}.js, server/tests/integration/012-ranking.test.js
- [x] T3 — Explore дар сервер: филтрҳо, категорияҳо, саҳифаҳо, маводи калон; мавзӯъ барои пост · AC: 012-AC18, 012-AC23, 012-AC24, 012-AC29, 012-AC41 · files: server/src/services/{explore,post}.js, server/tests/integration/012-explore.test.js
- [x] T4 — Home дар сервер: For You, бознашр, Favorites · AC: 012-AC1–AC6, 012-AC9–AC12 · files: server/src/services/{feed,favorite,followLog,postExtras}.js, server/tests/integration/012-{feed,favorites}.test.js
- [x] T5 — Тавсияи аккаунтҳо, рӯйхатҳои интихоб ва Reset · AC: 012-AC13–AC16, 012-AC33, 012-AC34 · files: server/src/services/{suggestions,preference}.js, server/tests/integration/012-{accounts,reset}.test.js
- [x] T6 — Hidden Words барои шарҳ ва дархости паём · AC: 012-AC36–AC39 · files: server/src/services/{hiddenWords,comment,relations,message,chatRows,conversation}.js, server/tests/integration/012-words.test.js
- [x] T7 — Акси пешнамоиши видеои пост; ҳазфи ҳисоб ва Data Download; мавзӯъ дар маълумоти санҷишӣ · AC: 012-AC41, 012-AC43 · files: server/src/media/pipeline.js, server/src/services/{accountRemoval,dataExport}.js, prisma/mock/build.mjs, server/tests/integration/012-account.test.js
- [x] T8 — Home дар браузер: се лента, бознашр, Follow, блоки аккаунтҳо, менюи пост бо «Баргардонидан» · AC: 012-AC1–AC11, 012-AC30 · files: client/src/features/{posts,interactions,reels,shell}/, e2e/012-home.spec.js
- [x] T9 — Explore дар браузер: филтрҳо, шабака, пешнамоиш, равзана, телефон, бозгашт; мавзӯъ дар Create · AC: 012-AC18–AC24, 012-AC29, 012-AC41 · files: client/src/features/{explore,search,interactions,posts/create}/, e2e/012-explore.spec.js
- [x] T10 — Панели рост, See All, About, Help, Privacy, Terms · AC: 012-AC8, 012-AC13–AC17 · files: client/src/features/{explore,shell}/, client/src/app/, e2e/012-people.spec.js
- [x] T11 — Settings «Танзими мундариҷа»: рӯйхатҳо, Reset, Hidden Words; папкаи дархостҳои пинҳон · AC: 012-AC10, 012-AC33–AC38 · files: client/src/features/{explore,settings,direct}/, e2e/012-settings.spec.js
- [x] T12 — Тестҳои кӯҳна ба суроғаи Following, 360 ва 1440 px, се забон, торик, клавиатура, роҳи пурраи ду ҳисоб, specs ва evidence · AC: 012-AC44 · files: e2e/, specs/explore.md, specs/{feed,reels,search,direct,settings,interactions}.md, changes/012-explore-recommendations/evidence.md

## Coverage

| AC                    | Вазифа          | Исбот                                                                        |
| --------------------- | --------------- | ---------------------------------------------------------------------------- |
| AC1–AC9               | T4, T8, T10     | integration барои тартиб ва такрор, e2e барои экран                          |
| AC10–AC12             | T4, T8, T11     | integration: қатъи обуна ва Block, e2e                                       |
| AC13–AC17             | T5, T10         | integration барои тартиб ва дӯстони Private, e2e                             |
| AC18–AC24, AC29       | T3, T9          | integration, e2e бо муш, клавиатура ва телефон                               |
| AC25–AC28, AC32, AC35 | T2              | integration бо вақти ивазшуда: ду пости баробар ва соати охир, корбари нав   |
| AC30, AC31, AC33      | T1, T5, T8, T11 | integration: ҳар маҳдудият × Home, Explore, Reels; e2e                       |
| AC34                  | T5, T11         | integration: тартиб пеш ва баъд, чӣ мемонад; e2e бо бекоркунӣ                |
| AC36–AC39             | T6, T11         | integration: калима × ҳолати ҳарф ва забон, шумора барои се бинанда, папка   |
| AC40                  | T1, T3, T4      | ҷадвали тест: ҳар навъи маводи манъ × ҳар филтр, бо рӯйхати пешакӣ сохташуда |
| AC41, AC42            | T1, T3, T7, T9  | integration барои курсор ва ду ҳисоб, e2e барои Retry ва Skeleton            |
| AC43                  | T7              | integration                                                                  |
| AC44                  | T12             | e2e, скриншотҳо                                                              |

## Risks

- Home акнун бо For You кушода мешавад. Тестҳои Chrome-и 002, 004, 006, 008, 010 ва 011, ки ба тартиби лента такя мекунанд, ба `/?variant=following` мегузаранд. Ҳар санҷиши ивазшуда дар evidence номбар мешавад.
- Маводи Private аз хатои як шарт берун баромада метавонад. Барои ҳамин қоида як ҷо аст (D2), ва тести ҷадвалӣ ҳар филтрро бо ҳар навъи маводи манъ месанҷад.
- `Comment.hidden` ба шумораи шарҳ дар ҳама ҷо, аз ҷумла омори 011, мерасад. Ҳама аз `countedComments` мегиранд, тести T6 шумораро дар лента, саҳифаи пост ва омор муқоиса мекунад.
- Ҳисоби хол ва машҳурӣ барои 2000 мавод дар ҳар боркунии аввал мешавад. T2 вақти онро бо маълумоти `npm run seed` чен мекунад.
- Тағйири Hidden Words дар ҳисоби калон ҳазорҳо шарҳро аз нав месанҷад. Барои лоиҳаи имтиҳонӣ кифоя аст.

## Log

- 2026-12-26 — навишта шуд, тасдиқро интизор аст.
- 2026-12-26 — Ваҳоб spec ва нақшаро бо шаш пешниҳод тасдиқ кард: нашри худӣ 24 соат, мавзӯъ барои пост ҳозир, тартиби аккаунтҳо, формулаи Trending, калимаи пурра дар Hidden Words, матнҳои About, Help, Privacy, Terms.
- 2026-12-26 — T1–T7 (сервер): рӯйхатҳои тайёр, қоидаи умумии `suggested`, хол, Trending, Explore, For You, Favorites, тавсияи ҳисобҳо, Reset, Hidden Words, акси пешнамоиш, ҳазф ва Data Download. ADR-0040.
- 2026-12-26 — T8–T11 (браузер): се лентаи Home, шабакаи Explore, панели рост, See All, саҳифаҳои About, Help, Privacy, Terms, «Танзими мундариҷа», папкаи дархостҳои пинҳон.
- 2026-12-26 — Қарор: пахши Home аз Following ё Favorites ба For You мебарад, дар худи For You лентаро нав мекунад. Пахши номи лентаи фаъол низ онро нав мекунад.
- 2026-12-26 — Суръат (хатари T2): 2000 нашр, 26 000 лайк, 40 000 тамошо, ҳамзамон бо ду гурӯҳи тест: саҳифаи аввали For You ва Explore 0,5–1,3 сония, саҳифаи навбатӣ то 0,3 сония.
- 2026-12-26 — T12: тестҳои кӯҳна ба Following ва менюи нав мувофиқ, чор камбудии намуд дар 360 px ислоҳ, санҷиши пурра (сервер 503, браузер 24 + 318), исбот дар `evidence.md`.
