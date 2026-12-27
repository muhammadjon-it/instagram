---
status: approved
change: "015"
spec: changes/015-live-stream/spec.md
created: 2026-12-26
---

# 015 — Нақшаи иҷро (Live)

## Approach

Аввал шарти оғоз: 013 ва 014 тайёр ва якҷоя шудаанд, spec ва технология тасдиқ шудаанд. Баъд T1, прототипи хурд: як пахшкунанда ва ду тамошобин. Агар он кор накунад, пеш аз навиштани боқимонда меистем ва роҳи дигар мегирем. Баъд сервер, экранҳо, меҳмонон ва дар охир сабт. Ҳар вазифа аз тести сурхи `[015-ACn]` сар мешавад.

## Чӣ тавр кор мекунад

```text
Камераи пахшкунанда ──1 нусха──► сервери мо (mediasoup) ──► тамошобини 1
                                                        ├──► тамошобини 2
                                                        └──► … то 50
Шарҳ, дил, савол, шумора ◄──────► Socket.IO (аллакай ҳаст)
```

Пахшкунанда видеоро танҳо **як бор** мефиристад. Сервер онро ба ҳама тақсим мекунад. Чунин сервер SFU ном дорад.

## Технологияи нав (розигии ҳарду лозим аст)

| | `mediasoup` 3.40 | `mediasoup-client` 3.29 |
|---|---|---|
| Чист | сервери медиаӣ: видеоро мегирад ва тақсим мекунад | қисми браузерии он |
| Дар куҷо | `server/src/liveRoom/` | `client/src/features/live/` |
| Нарх | ройгон, литсензияи ISC | ройгон, ISC |
| Насб | `npm install`, файли тайёри Windows худаш меояд (2,5 МБ) | `npm install --prefix client` |

**Бе он чӣ мешавад:** браузери пахшкунанда бояд ба ҳар тамошобин нусхаи алоҳида фиристад. Барои 50 нафар ин 50 × 1,5 = 75 Мбит/с аст, интернет ва компютери оддӣ намебардоранд.

**Далел:** [ҳуҷҷати насб](https://mediasoup.org/documentation/v3/mediasoup/installation/) мегӯяд, ки файли тайёр худкор бор мешавад ва Node.js 22+ лозим аст (дар мо 24). Мавҷудияти файли `win32-x64` барои 3.40.0 дар GitHub 26.12.2026 санҷида шуд. Худи китобхона ҳанӯз насб **нашудааст**.

**Роҳҳои дигар ва чаро не:**

| Роҳ | Чаро не |
|---|---|
| Мустақим аз браузер ба браузер (мисли занги 014) | барои 2–4 нафар хуб, барои 50 не |
| LiveKit | ройгон, вале барномаи алоҳида аст, ва [сабташ](https://docs.livekit.io/transport/self-hosting/egress/) Docker ва Redis мехоҳад |
| HLS бо FFmpeg | китобхонаи нав намехоҳад, вале таъхир чандин сония аст ва меҳмон бо пахшкунанда гап зада наметавонад |
| Хидмати абрӣ (Agora, Twilio) | пулакӣ, R-141 манъ мекунад |

## Decisions

- D1 — Канал: пайвасти мавҷудаи `/api/socket`. Ҳодисаҳои Live пешванди `live:` доранд ва дар файли худ, `server/src/liveRoom/events.js`, меистанд. Дар `server/src/live.js` танҳо ҷои пайваст илова мешавад. `/api/live` суроғаҳои оддии HTTP аст.
- D2 — Видео дар хотираи сервер, далелҳо дар база. `Live` (соҳиб, ном, аудитория, `LIVE`/`ENDED`, вақтҳо, сабаби анҷом, дилҳо, шарҳҳо хомӯш, шарҳи маҳкам, саволи намоён). Индекси беназири қисман «як соҳиб — як эфири `LIVE`» эфири дуюми ҳамзамонро дар худи база манъ мекунад.
- D3 — `LiveViewer` (эфир ва ҳисоб, якбора; `removedAt`): аз он шумораи беназир ва манъи бозгашт. `LiveGuest` (`INVITED`, `REQUESTED`, `JOINED`, `LEFT`, `REMOVED`, `DECLINED`). `LiveComment` (`COMMENT` ё `QUESTION`). `LiveRecording`.
- D4 — Ягона қоидаи «кӣ мебинад»: `services/liveAccess.js`, мисли `storyAccess.js`. Саҳифа, навори Stories, корт, огоҳинома, воридшавӣ ба видео ва шарҳ танҳо аз он мегузаранд.
- D5 — Баровардани фаврӣ (AC30): баъди Block, Private, Deactivate, ҳазф, Logout ва тағйири Close Friends controller `liveRooms.recheck(accountId)`-ро даъват мекунад. Ғайр аз ин сервер ҳар 10 сония ҳуқуқи ҳамаро бо як дархост месанҷад, пас ҷои фаромӯшшуда ҳам пӯшида мешавад.
- D6 — Ҷойи меҳмон ва тамошобин зери қулфи база гирифта мешавад (`db/lock.js`), пас меҳмони чоруми ҳамзамон намегузарад.
- D7 — Пайвасти пахшкунанда: `hostLostAt` дар база. Кори даврӣ эфири зиёда аз 60 сония беҷавоб ё 4-соатаро тамом мекунад. Баъди бозоғозии сервер ҳуҷраи нав ҳангоми баргаштани пахшкунанда сохта мешавад, `id`-и эфир ҳамон мемонад.
- D8 — Сифат: 720p, 30 кадр, то 1,5 Мбит/с `[ASSUMPTION]`, VP8 ва Opus. Меҳмон 480p. Сервер видеоро аз нав намефишурад, танҳо мефиристад, пас процессор кам банд мешавад.
- D9 — Сабт дар браузери пахшкунанда (`MediaRecorder`): экрани тақсимшуда ва садои ҳама ба як файл, қисмҳои 5-сонияина ба сервер мераванд. Баъди анҷом FFmpeg онҳоро бе фишурдани дубора якҷоя мекунад. Чаро на дар сервер: сабти то 4 видеои ҷудо ва баъд пайваст кардани онҳо барои эфири 4-соата соатҳо процессорро банд мекард. Камбудӣ: агар компютери пахшкунанда хомӯш шавад, то 5 сонияи охир гум мешавад. Сабт дар табби пинҳон дар T1 санҷида мешавад.
- D10 — Файли сабт дар `MEDIA_ROOT/live/`, берун аз ҷадвали `Media`: он то 4 соат аст ва аз ҳадди видеои пост мегузарад. Кори ҳарсоата файлҳои аз 30 рӯз кӯҳнаро нест мекунад.
- D11 — Reel аз сабт: FFmpeg то 3 дақиқаро мебурад, `Media`-и навъи `reel` месозад ва Draft-и 010 кушода мешавад. Create Reel аз нав навишта намешавад.
- D12 — Огоҳиномаҳо: навъҳои `LIVE_STARTED` ва `LIVE_INVITE` дар `services/notify.js`, танзими хомӯшкунӣ дар Settings. Корт: `cardKind = LIVE`.
- D13 — Hidden Words ва Restrict аз функсияҳои мавҷуда (`hiddenWords.js`, `relations.js`). Шарҳҳои эфир ҳангоми фиристодан ба ҳар бинанда филтр мешаванд, на дар браузер.
- D14 — Танзимҳо дар `config.js`: `LIVE_MIN_FOLLOWERS` (1), `LIVE_MAX_VIEWERS` (50), `LIVE_IP` (127.0.0.1), `LIVE_PORT` (40000). Ҳама ихтиёрианд. Видео аз як порт меравад, пас дар Windows Firewall танҳо якто кушода мешавад.
- D15 — Камера ва микрофон: агар 014 коди умумии иҷозатро сохта бошад, ҳамонро истифода мебарем. Агар не, `features/live/useCamera.ts`.

## Contracts

- `GET /api/live/limits` → `{ allowed, reason, followers, needed }`. `POST /api/live { title?, audience }`, `Idempotency-Key` ҳатмист.
- `GET /api/live/:id` → ҳолат, пахшкунанда, меҳмонон, огоҳии Block. `POST /api/live/:id/end` → омор.
- `GET /api/live/:id/viewers`, `/questions` (танҳо пахшкунанда), `DELETE /api/live/:id/viewers/:accountId`.
- `POST /api/live/:id/comments`, `DELETE …/:commentId`, `PATCH /api/live/:id { commentsOff?, pinnedCommentId?, shownQuestionId? }`.
- `POST /api/live/:id/guests { accountId? }` (даъват ё дархост), `PATCH …/guests/:accountId { status }`.
- `PUT /api/live/:id/recording/:part` (қисми сабт), `GET /api/live/recordings`, `GET …/:id/file`, `DELETE …/:id`, `POST …/:id/reel { startMs, endMs }`.
- Socket, аз браузер бо ҷавоб: `live:join`, `live:connect`, `live:produce`, `live:consume`, `live:leave`, `live:heart`. Аз сервер: `live:state`, `live:comment`, `live:comment-removed`, `live:hearts`, `live:count`, `live:producer`, `live:removed`, `live:ended`.
- Саҳифаҳо: `/create/live`, `/live/[id]`, `/archive/live`.

## Files

| Кӣ | Файл | Чаро |
|---|---|---|
| Нав | `client/src/features/live/`, `client/src/app/(app)/{live,create/live,archive/live}/`, `server/src/liveRoom/`, `server/src/services/{live,liveAccess,liveComment,liveGuest,liveRecording}.js`, route ва controller | кори асосӣ |
| Ваҳоб | `services/{notify,notification,card,accountRemoval,dataExport}.js`, `features/{notifications,direct,settings,profile}/` | огоҳинома, корт, ҳазф, нишонаи LIVE |
| Муҳаммадҷон, бо розигии ӯ | `features/shell/CreateMenu.tsx`, `features/stories/StoryBar.tsx`, `services/storyBar.js`, `services/closeFriends.js` | банди Live, нишона дар навор |
| Муштарак | `prisma/`, `package.json`, `client/package.json`, `server/src/{live,server,config}.js`, `docs/{TECHNOLOGIES,STRUCTURE,database-setup}.md` | ҷадвалҳо, китобхона, танзим |

## Tasks

- [ ] T0 — Шарти оғоз: 013 ва 014 дар `vahob`, тестҳо сабз, spec, нақша ва `mediasoup` тасдиқшуда, коди камераи 014 дида шуд (D15)
- [ ] T1 — Прототип дар папкаи алоҳида, ба `main` намеравад: як пахшкунанда, ду тамошобин, як меҳмон ва сабти 5-дақиқа дар Chrome. Чен мекунем: таъхир, процессор, хотира, сабт дар табби пинҳон. Натиҷа ва ADR-и нав · AC: 015-AC8, 015-AC31
- [ ] T2 (код тайёр, тест нест) — Migration, `liveAccess.js`, танзимҳо · AC: 015-AC4, 015-AC9 · files: prisma/, server/src/services/liveAccess.js, server/tests/integration/015-access.test.js
- [ ] T3 (код тайёр, тест нест) — Оғоз, анҷом, ҳад, 4 соат, 60 сония · AC: 015-AC2, 015-AC4, 015-AC7, 015-AC24, 015-AC28 · files: server/src/services/live.js, server/tests/integration/015-life.test.js
- [ ] T4 (код тайёр, тест нест) — Ҳуҷраи медиаӣ ва воридшавӣ, ҳадди 50, баровардани фаврӣ · AC: 015-AC8–AC11, 015-AC17, 015-AC29–AC31 · files: server/src/liveRoom/, server/tests/integration/015-room.test.js
- [ ] T5 (код тайёр, тест нест) — Шарҳ, дил, савол дар сервер · AC: 015-AC12–AC16 · files: server/src/services/liveComment.js, server/tests/integration/015-comments.test.js
- [ ] T6 (код тайёр, тест нест) — Меҳмонон дар сервер · AC: 015-AC19–AC23 · files: server/src/services/liveGuest.js, server/tests/integration/015-guests.test.js
- [ ] T7 (код тайёр, тест нест) — Огоҳинома, навори Stories, нишонаи LIVE, корти Direct · AC: 015-AC5, 015-AC6, 015-AC18 · files: server/src/services/{notify,storyBar,card}.js, server/tests/integration/015-notify.test.js
- [ ] T8 (код тайёр, тест нест) — Сабт: қисмҳо, якҷоякунӣ, 30 рӯз, буридан барои Reel, ҳазфи ҳисоб, экспорт · AC: 015-AC25–AC27, 015-AC32 · files: server/src/services/liveRecording.js, server/tests/integration/015-recording.test.js
- [ ] T9 (код тайёр, тест нест) — Экрани омодагӣ ва пахшкунанда · AC: 015-AC1–AC4, 015-AC7, 015-AC14, 015-AC24 · files: client/src/features/live/, e2e/015-host.spec.js
- [ ] T10 (код тайёр, тест нест) — Экрани тамошобин: видео, шарҳ, дил, савол, Retry, «Эфир пур аст» · AC: 015-AC8–AC18, 015-AC28, 015-AC29 · files: client/src/features/live/, e2e/015-watch.spec.js
- [ ] T11 (код тайёр, тест нест) — Меҳмонон дар браузер: розигӣ, тақсими экран, огоҳии Block · AC: 015-AC19–AC23 · files: client/src/features/live/, e2e/015-guests.spec.js
- [ ] T12 (код тайёр, тест нест) — Сабт дар браузер, Archive, боргирӣ, Reel · AC: 015-AC25–AC27 · files: client/src/features/live/, e2e/015-recording.spec.js
- [ ] T13 — 360 ва 1440 px, се забон, торик, клавиатура, роҳи пурра бо 4 браузер, specs ва evidence · AC: 015-AC33 · files: e2e/015-{layout,path}.spec.js, specs/live.md, changes/015-live-stream/evidence.md

Тартиб: T0 → T1 → T2 → T3 → T4 → (T5, T6, T7, T8) → T9 → T10 → T11 → T12 → T13. Агар вақт кам бошад, баъди T10 эфири оддӣ бо шарҳ ва дил аллакай кор мекунад. Меҳмонон (T6, T11) ва сабт (T8, T12) баъд илова мешаванд, вале то онҳо 015 «тайёр» ҳисоб намешавад.

## Coverage

| AC | Вазифа | Исбот |
|---|---|---|
| AC1–AC4, AC7 | T2, T3, T9 | integration, e2e бо камераи сохтаи Chrome |
| AC5, AC6, AC18 | T7, T10 | integration ва e2e |
| AC8–AC11 | T2, T4, T10 | integration, e2e бо ду тамошобин; таъхир дар T1 |
| AC12–AC17 | T4, T5, T9, T10 | integration, аз ҷумла Restrict, Hidden Words, Block |
| AC19–AC23 | T6, T11 | integration бо дархостҳои ҳамзамон, e2e бо 4 браузер |
| AC24–AC27, AC32 | T3, T8, T9, T12 | integration бо файли воқеӣ ва вақти ивазшуда, e2e |
| AC28–AC31 | T1, T3, T4, T10 | integration бо муҳлати кӯтоҳ, e2e бо қатъи шабака |
| AC33 | T13 | e2e, скриншотҳо |

Chrome камераи сохта дорад (`--use-fake-device-for-media-stream`), пас тестҳо камераи воқеӣ намехоҳанд. Як бор бо камера ва микрофони воқеӣ дастӣ месанҷем.

## Risks

- **Хотира ва процессор.** Компютер 8 ГБ дорад. Чор Chrome бо видео дар як вақт вазнин аст. 50 тамошобинро бо браузер санҷида наметавонем, ҳадро бо пайвастҳои сохтаи сервер месанҷем.
- **Камера аз телефон `https` мехоҳад** ([MDN](https://developer.mozilla.org/en-US/docs/Web/API/MediaDevices/getUserMedia)). Намоиш дар як компютер бо `localhost` аст. `https` қарори алоҳида мехоҳад.
- **Windows Firewall** ҳангоми оғози аввал иҷозат мепурсад. Барои `localhost` лозим нест, барои компютери дигар «Allow» лозим аст.
- **Насб.** Агар интернет файли тайёрро набиёрад, `npm install` онро аз код месозад, ки Python ва Visual Studio мехоҳад. Он гоҳ меистем ва бори дигар кӯшиш мекунем, на он барномаҳоро насб.
- **`server/src/live.js`-ро 014 низ иваз мекунад.** Аз ин рӯ 015 баъди якҷоя шудани 014 сар мешавад.
- **Migration** танҳо ҷадвал ва навъҳои нав илова мекунад, маълумоти мавҷударо нест намекунад.

## Log

- 2026-12-26 — навишта шуд. Ваҳоб гуфт, ки код баъди тайёр шудани 013 ва 014 сар мешавад. Тасдиқи spec, нақша ва `mediasoup`-ро интизор аст.
- 2026-12-26 — Ваҳоб spec, нақша ва `mediasoup`-ро тасдиқ кард. Барои T0 мондааст: 013 ва 014 дар `vahob`, розигии Муҳаммадҷон ба `mediasoup`.
- 2026-12-26 — Ваҳоб гуфт: аввал бе тест, зудтар. Коди T2–T12 навишта шуд, тестҳои `[015-ACn]` нестанд, пас вазифаҳо қайд нашудаанд. Прототипи алоҳида (T1) сохта нашуд: худи эфир дар Chrome бо камераи сохта ва ду ҳисоб санҷида шуд.
  - Кор кард: оғоз, тамошо, шарҳ, дил, савол дар экран, меҳмон бо дархост, аз нав кушодани саҳифаи пахшкунанда, Block (0,4 сония), хориҷ кардан, натиҷа, сабт, Reel, корти Direct, огоҳинома, LIVE дар навор.
  - Санҷида нашуд: эфири Close Friends, даъват, меҳмони дуюм ва сеюм, ҳадди 50, огоҳии Block бо меҳмон, анҷоми 4 соат, 60 сония, нест шудани файл баъди 30 рӯз, экспорт ва ҳазфи ҳисоб, намуди торик, клавиатура, камераи воқеӣ.
  - Фарқ аз нақша: ҳуқуқ ба ҷои hook-ҳо (D5) ҳар 2 сония санҷида мешавад, пас файлҳои Block, Close Friends ва Settings дахл нашуданд; ҳадди тамошобин дар хотираи ҳуҷра аст, на бо қулфи база (сервер як раванда аст); меҳмонон дар `services/live.js`, на дар файли алоҳида; сабт дар худи `MEDIA_ROOT`, на дар папкаи `live/`.
- 2026-12-27 — Муҳаммадҷон гуфт: ҳадди обуначӣ барои эфир аз 1000 ба 1 фаромад (CR-007). Тест `server/tests/015-config.test.js` навишта шуд, иҷро нашудааст.
