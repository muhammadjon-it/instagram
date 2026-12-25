---
status: approved
change: "010"
spec: changes/010-reels/spec.md
created: 2026-12-25
---

# 010 — Нақшаи иҷро (Reels)

## Approach

Аввал Reel ба ҷадвали `Post` мегузарад (ADR-0033), то лайк, шарҳ, захира, бознашр, бойгонӣ ва дастрасӣ аз 006 бе нусха кор кунанд. Баъд коркарди видео, рӯйхатҳо ва плеер, баъд Create, садо, Remix, тавсия ва таърих. Ҳар вазифа аз тести сурхи `[010-ACn]` сар мешавад.

## Decisions

- D1 — `Post.kind` (`POST`, `REEL`). Migration сатрҳои `Reel`-ро бо ҳамон ID, вақт, ҳолат ва `pinnedAt` ба `Post` мегузаронад, `Media.postId`-ро мегузорад, баъд ҷадвали `Reel`-ро мебардорад. Агар шумораи сатрҳои кӯчида баробар набошад, migration меистад ва чизе иваз намешавад.
- D2 — `Post.inFeed`: барои пост ҳамеша `true`, барои Reel интихоби Share to Feed. Лента ва бахши Posts танҳо ҳамин майдонро месанҷанд. Reel-ҳои кӯҳна `false` мегиранд, чун ҳоло дар лента нестанд.
- D3 — Танзимҳои Reel дар `Post`: `allowDownload` (аввал `false` `[ASSUMPTION]`), `allowRemix` (аввал `true` `[ASSUMPTION]`), `remixOfId`. Дастури коркард дар `ReelEdit`: `trimStartMs`, `trimEndMs`, `coverAtMs`, `coverMediaId`, `audioId`, `audioStartMs`, `videoVolume`, `audioVolume`.
- D4 — FFmpeg дар навбати мавҷуда як бор меравад: буридан → (Remix) ду видео паҳлу ба паҳлу → омехтани садо → H.264/AAC. Файли аслӣ мемонад, пас Retry бе боргузории дубора кор мекунад. Cover файли алоҳидаи WebP аст: `Media.posterKey`, суроға `GET /api/media/:id/poster`, бо ҳамон санҷиши ҳуқуқ.
- D5 — `Audio` (`ORIGINAL` ё `UPLOAD`, ном, соҳиб, файл, `sourcePostId`). Садои аслӣ ҳангоми коркард ба M4A ҷудо мешавад. 017 навъи `LIBRARY`-ро илова мекунад. `SavedAudio` барои захира.
- D6 — Ҳуқуқ танҳо аз як ҷо: `services/access.js` (`viewablePosts`) шарти Remix-ро низ мегирад: асл `PUBLISHED` ва ҳисоби он Public бошад. Рӯйхат, файл, Cover, Download, корт ва Saved ҳамин шартро мехонанд.
- D7 — `Account.privateSince` вақти Private шуданро нигоҳ медорад. Кори ҳарсоатаи мавҷуда Remix-ҳоеро, ки аслашон зиёда аз 24 соат Private аст, бо файлҳояшон нест мекунад. То он вақт D6 онҳоро аллакай пинҳон медорад.
- D8 — `PostView` — як сатр барои ҳар оғози навозиш: `watchedMs`, `completed`, `createdAt`, `historyHidden`. Пок кардани таърих танҳо `historyHidden`-ро мегузорад, пас омори 011 дуруст мемонад. Видео «то охир» аст, агар 95% дида шуда бошад `[ASSUMPTION]`.
- D9 — Хол ҳар дафъа аз худи сатрҳо (лайк, захира, шарҳ, бознашр, обуна, мубодила, тамошо, `PostPreference`) бо як SQL ҳисоб мешавад ва сабт намешавад. Пас бекор кардани амал холро худ аз худ бекор мекунад. Функсия дар `services/interest.js`, 012 ҳамонро истифода мебарад. Мубодила дар ҷадвали `ShareMark` (корбар ва пост, як бор) қайд мешавад.
- D10 — `PostTopic` (то 3 аз 15 мавзӯи R-067) ва ҳештеги ҳамноми мавзӯъ якҷоя мавзӯъҳои маводро медиҳанд.
- D11 — For You дар аввал рӯйхати то 200 ID-ро месозад ва онро дар cursor-и имзошуда не, балки дар хотираи сервер 30 дақиқа нигоҳ медорад `[ASSUMPTION]`: тамошои нав тартиби ҷорӣ ва саҳифабандиро вайрон намекунад. Ҳангоми додани ҳар саҳифа ҳуқуқ аз нав санҷида мешавад. Агар рӯйхат гум шавад, нав сохта мешавад ва браузер такрорҳоро мепартояд.
- D12 — Плеер: рӯйхати амудӣ бо CSS `scroll-snap`, дар DOM танҳо Reel-и ҷорӣ ва ҳамсояҳо видео доранд. `playerStore`-и 004 (садо, таваққуф) истифода мешавад. Суроға ҳангоми гузаштан `/reels/<id>` мешавад.
- D13 — Draft дар сервер: `Post.state = DRAFT` бо файли боршуда ва `ReelEdit`. Ҳеҷ рӯйхат, шумора ё навбати коркард онро намебинад. 017 ҳаминро барои пост истифода мебарад.
- D14 — Create Reel қадамҳои худро дорад: видео → буридан ва Cover → садо → тавсиф ва танзимҳо → нашр. Равзана, пешрафт ва навори ҳолат аз 004.
- D15 — Огоҳиномаҳо навъи нав намехоҳанд: лайк, шарҳ ва қайди Reel ҳамон навъҳои постанд. Remix огоҳинома намедиҳад `[ASSUMPTION]`.

## Contracts

- `GET /api/reels?tab=for-you|following|friends&cursor=` → `{ reels, nextCursor }`. `GET /api/reels/:id`.
- `POST /api/reels { mediaId, caption?, topics?, trim?, cover?, audio?, remixOfId?, commentsOff?, allowDownload?, allowRemix?, inFeed?, draft? }`, `Idempotency-Key` ҳатмист.
- `PATCH /api/reels/:id` (тавсиф, Cover, танзимҳо; барои Draft ҳама чиз), `POST /api/reels/:id/publish`, `GET /api/reels/drafts`.
- Ҳазф, бойгонӣ, Retry, лайк, шарҳ, захира ва бознашр: route-ҳои мавҷудаи `/api/posts/:id/…`.
- `POST /api/reels/:id/views` → `{ viewId }`, `PATCH /api/reels/views/:viewId { watchedMs }`.
- `PUT`, `DELETE /api/posts/:id/preference { kind }`, `PUT`, `DELETE /api/profiles/:id/suggestions`.
- `GET /api/reels/history?from=&to=&author=&cursor=`, `DELETE /api/reels/history[/:postId]`.
- `GET /api/reels/:id/download`, `GET /api/media/:id/poster`.
- `GET /api/audio/:id`, `GET /api/audio/:id/reels?cursor=`, `POST /api/audio`, `PUT`, `DELETE /api/audio/:id/save`, `GET /api/audio/saved`.
- Корти чат: `cardKind = REEL`. Ҷустуҷӯ: `type=reels`.
- Саҳифаҳо: `/reels`, `/reels/[id]`, `/audio/[id]`, `/create/reel`, `/settings/history`.

## Files

| Кӣ | Файл | Чаро |
|---|---|---|
| Нав | `client/src/features/reels/`, `client/src/app/(app)/{reels,audio}/`, `server/src/services/{reel,reelFeed,audio,interest,view,preference}.js` ва route/controller-ҳо, `server/src/media/reelRender.js` | кори асосӣ |
| 004, 006, 008 | `features/posts/{create,playerStore,PostCard,Carousel}`, `features/interactions/{PostActions,PostMenu,Comments,ProfileGrid,SavedPage,ArchivePage}`, `services/{post,publication,feed,media,repost,save,card}.js`, `media/{pipeline,uploads}.js` | Reel ҳамчун пост |
| 003, 005, 007, 009 | `services/{profileContent,profile,search,share,accountRemoval,dataExport}.js`, `features/profile/ProfileTabs.tsx`, `features/search/`, `features/direct/Cards.tsx`, `features/settings/` | профил, ҷустуҷӯ, корт, таърих |
| Муштарак | `prisma/`, `prisma/mock/{build,apply}.mjs`, `docs/STRUCTURE.md`, `server/src/server.js`, `shared/i18n/errors.ts` | ҷадвал, маълумоти намоишӣ, кори ҳарсоата |

## Tasks

- [x] T1 — Migration: `Post.kind`, кӯчонидани `Reel`, ҷадвалҳои нав, ADR-0038 · AC: 010-AC37 · files: prisma/, docs/adr/, server/tests/integration/010-schema.test.js
- [x] T2 — Reel ҳамчун пост дар ҳамаи хизматҳо: профил, лента, маҳкам, шумора, экспорт, ҳазфи ҳисоб, маълумоти намоишӣ · AC: 010-AC23, 010-AC27, 010-AC36 · files: server/src/services/, prisma/mock/, server/tests/integration/010-posts.test.js
- [x] T3 — Коркард: буридан, Cover, омехтани садо, Retry · AC: 010-AC20, 010-AC21, 010-AC25, 010-AC26 · files: server/src/media/, server/tests/integration/010-render.test.js
- [x] T4 — Create, таҳрир, Draft ва танзимҳо дар сервер · AC: 010-AC19, 010-AC22, 010-AC24, 010-AC28 · files: server/src/services/reel.js, server/tests/integration/010-create.test.js
- [x] T5 — Аудио: саҳифа, захира, боргузорӣ, садои аслӣ · AC: 010-AC16–AC18 · files: server/src/services/audio.js, server/tests/integration/010-audio.test.js
- [x] T6 — Remix ва мӯҳлати 24 соат · AC: 010-AC29, 010-AC30 · files: server/src/services/reel.js, server/src/media/reelRender.js, server/tests/integration/010-remix.test.js
- [x] T7 — Тамошо, таърих, танзими тавсия ва хол · AC: 010-AC31–AC35 · files: server/src/services/{view,preference,interest}.js, server/tests/integration/010-interest.test.js
- [x] T8 — Following, Friends ва For You, Download, корт, ҷустуҷӯ · AC: 010-AC2, 010-AC3, 010-AC8, 010-AC12, 010-AC13, 010-AC31, 010-AC38 · files: server/src/services/reelFeed.js, server/tests/integration/010-feed.test.js
- [x] T9 — Плеер дар браузер: гузаштан, клавиатура, ангушт, садо, пешакӣ омода кардан · AC: 010-AC1, 010-AC4–AC9 · files: client/src/features/reels/, client/src/app/(app)/reels/, e2e/010-player.spec.js
- [x] T10 — Тугмаҳо, шарҳҳо, менюҳо, Share, Follow · AC: 010-AC10–AC15, 010-AC27, 010-AC28 · files: client/src/features/{reels,interactions,direct}/, e2e/010-actions.spec.js
- [x] T11 — Create Reel ва Draft дар браузер · AC: 010-AC19–AC26 · files: client/src/features/reels/create/, e2e/010-create.spec.js
- [x] T12 — Саҳифаи аудио, Use Audio ва Remix дар браузер · AC: 010-AC16–AC18, 010-AC29 · files: client/src/features/reels/, client/src/app/(app)/audio/, e2e/010-audio.spec.js
- [x] T13 — Watch History, Reels дар профил, Saved, бойгонӣ ва ҷустуҷӯ · AC: 010-AC23, 010-AC34, 010-AC38 · files: client/src/features/{settings,profile,interactions,search}/, e2e/010-history.spec.js
- [x] T14 — 360 ва 1440 px, се забон, торик, клавиатура, роҳи пурраи ду ҳисоб, specs ва evidence · AC: 010-AC39 · files: e2e/010-{layout,path}.spec.js, specs/reels.md, changes/010-reels/evidence.md

## Coverage

| AC | Вазифа | Исбот |
|---|---|---|
| AC1, AC4–AC9 | T9 | e2e дар Chrome, телефон ва компютер |
| AC2, AC3, AC31, AC32 | T7, T8 | integration бо ҷадвали холҳо, e2e |
| AC10–AC15 | T8, T10 | integration ва e2e |
| AC16–AC18 | T5, T12 | integration ва e2e |
| AC19–AC26 | T3, T4, T11 | integration бо видеои воқеии FFmpeg, e2e |
| AC27, AC28 | T2, T4, T10 | integration ва e2e |
| AC29, AC30 | T6, T12 | integration бо вақти ивазшуда, e2e |
| AC33–AC35 | T7, T13 | integration ва e2e |
| AC36 | T2, T8 | ҷадвали тест: ҳар дархост ва ҳар навъи бинанда |
| AC37 | T1 | migration дар базаи дорои Reel-ҳои кӯҳна |
| AC38 | T8, T13 | integration ва e2e |
| AC39 | T14 | e2e, скриншотҳо |

## Risks

- T1 ҷадвали `Reel`-ро нест мекунад. Маълумот пештар ба `Post` мегузарад ва шумора санҷида мешавад; ин қадам «ҳа»-и корбарро мехоҳад.
- `Post` дар бисёр ҷо истифода мешавад. Агар ягон рӯйхат `kind` ё `inFeed`-ро нафаҳмад, Reel дар ҷойи нодуруст мебарояд. T2 барои ҳар рӯйхат тест дорад.
- Агар Муҳаммадҷон 010-ро дар компютераш сар карда бошад, кор дукарата мешавад: пеш аз T1 ба ӯ хабар додан лозим аст.
- Омехтани садо ва Remix вақти коркардро зиёд мекунанд: навбат як-як меравад, ҳадди видео 3 дақиқа аст.
- Хондани худкори видео бо садо ба браузер вобаста аст: агар Chrome садоро манъ кунад, Reel бе садо сар мешавад ва тугмаи садо намоён аст.

## Log

- 2026-12-25 — навишта шуд, тасдиқро интизор аст.
- 2026-12-25 — Ваҳоб spec ва нақшаро тасдиқ кард, аз ҷумла нест кардани ҷадвали кӯҳнаи `Reel` баъди кӯчонидан.
- 2026-12-25 — T1–T8 (сервер) тайёр, тестҳои `server/tests/integration/010-*.test.js` гузаштанд. `npm test`-и пурра ҳанӯз иҷро нашудааст.
- 2026-12-25 — T9–T13 дар браузер навишта шуданд, typecheck ва build гузаштанд, вале тестҳояшон пурра нестанд, барои ҳамин қайд нашудаанд. Кор бо хоҳиши Ваҳоб ин ҷо истод. Давомаш дар `PROGRESS.md`.
- 2026-12-25 — T9–T14 тайёр: плеер, тугмаҳо, Create Reel, садо, Remix, таърих, ҷустуҷӯ, `specs/reels.md`, `evidence.md`.
- 2026-12-25 — ҳангоми санҷиши пурра ду хато ёфт ва ислоҳ шуд: рӯйхатҳои For You дар хотираи сервер бармаҳал нест мешуданд (`reelFeed.js`); рӯйхати «Likes», ки дарҳол баъди лайк кушода шавад, холӣ мемонд (`interactions/api.ts`).
- 2026-12-25 — тестҳои 005, 007 филтри Reels ва бахши таърихро дар бар гирифтанд. Тестҳои migration-и 009 ва 010 вақти зиёдтар гирифтанд: дар санҷиши пурра 60 сония намерасид.
