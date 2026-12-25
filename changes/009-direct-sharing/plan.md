---
status: approved
change: "009"
spec: changes/009-direct-sharing/spec.md
created: 2026-12-25
---

# 009 — Нақшаи иҷро (Direct ва мубодила)

## Approach

Аввал база ва қоидаҳои чат дар сервер, баъд канали зинда, баъд экранҳо, баъд файл, овоз ва Share. Коди мавҷуд (`message.js`, `conversation.js`, `live.js`, боргузорӣ, `search_key`) васеъ мешавад, нусха сохта намешавад. Ҳар вазифа аз тести сурхи `[009-ACn]` сар мешавад. Код танҳо баъди тасдиқи spec ва ин нақша.

## Decisions

- D1 — Паём бо HTTP фиристода мешавад, Socket.IO танҳо хабар медиҳад. Ҳамаи санҷишҳои ҳуқуқ дар як ҷо мемонанд, ва қатъи канал паёмро гум намекунад.
- D2 — `Conversation.pairKey` (ду ID бо тартиб) дар база ягона аст, пас ду дархости ҳамзамон ду чат намесозад. Барои гурӯҳ (014) он холӣ мемонад.
- D3 — Ҳолати ҳар иштирокчӣ дар `ConversationParticipant`: `acceptedAt`, `clearedSeq`, `deliveredSeq`, `seenSeq` (рақами паём, на вақт). Папка сабт намешавад, ҳангоми хондан ҳисоб мешавад: Restrict → Requests; `acceptedAt` ё Follow → Chats; вагарна Requests. Пас бекор кардани Restrict чизеро ислоҳ кардан намехоҳад. Навиштан ба чат `acceptedAt`-ро мегузорад.
- D4 — Follow-и баъдина чатро ба Chats мебарад, Unfollow чати қабулнашударо ба Requests бармегардонад. Чати навишта ё қабулшуда намеҷунбад.
- D5 — Паёмҳо рақами афзояндаи `seq` мегиранд: тартиб ва саҳифабандӣ бо он аст, на бо вақти соат. `version` ҳангоми ҳар тағйир рақами нав мегирад, пас баъди қатъи шабака як дархост (`changes?since=version`) ҳам паёмҳои нав, ҳам тағйирёфтаро медиҳад. Ҳар навиштан аввал сатри чатро қулф мекунад (ADR-0037).
- D6 — Unsend сатрро холӣ мекунад ва `unsentAt` мегузорад: матн, файл ва корт нест мешаванд. Сатр мемонад, то браузери аз шабака баромада низ паёмро гирад. Дар экран чизе намемонад.
- D7 — Ҳар корбар дар Socket.IO хонаи `account:<id>` дорад. Ҳодиса танҳо ба хонаи иштирокчиён меравад, пас шахси сеюм онро ҳеҷ гоҳ намегирад. Корт дар ҳодиса нест: браузер онро бо ҳуқуқи худаш мехонад.
- D8 — Online дар хотираи сервер аст (пайвасти кушода), `lastActiveAt` дар `Account` ҳангоми пайваст ва баромадан навишта мешавад. Сервери мо як раванд аст, Redis лозим нест.
- D9 — Файл ҳамон роҳи `init → content → complete` меравад. Навъи нави `message-voice`: то 60 сония, 20 МБ. Chrome овозро WebM ё MP4 сабт мекунад, сервер онро бо FFmpeg ба M4A мегардонад. Барои ин навъ `audio/webm` ва `audio/ogg` иҷозат дода мешаванд; ҷадвали файлҳои R-017 барои файли интихобшуда тағйир намеёбад.
- D10 — Корт дар паём танҳо навъ ва ID дорад (`POST`, `STORY`, `PROFILE`). Мазмун ҳангоми хондан бо қоидаҳои мавҷуда (`viewablePosts`, `viewableStories`, `visibleAccount`) гирифта мешавад, пас ҳуқуқ ҳамеша ҷорист. `REEL` ва `LIVE`-ро 010 ва 015 илова мекунанд.
- D11 — `Post.shareCount` дар ҳамон транзаксияи паём ё Story зиёд мешавад. Такрори ҳамон `clientMessageId` онро зиёд намекунад.
- D12 — Матнҳои нофиристода дар хотираи саҳифа (Zustand) ҳастанд. Баъди пӯшидани браузер паёми Failed гум мешавад, матни навишташуда не: он дар `sessionStorage` аст.
- D13 — Ҷустуҷӯи паём бо `search_key`-и 007 ва танҳо дар чатҳои худи корбар, баъди `clearedSeq`.
- D14 — Огоҳинома: навъҳои `MESSAGE` ва `STORY_REPLY`, `targetKey` — ID-и чат. Паёми нав ҳамон сатрро боло мебарад ва нохонда мекунад.
- D15 — `Report.kind = MESSAGE` ва майдони `snapshot` (матн ё ID-и файл). Файли шикоятшуда ҳангоми Unsend нест намешавад.

## Contracts

- `GET /api/conversations?folder=chats|requests&cursor=` → `{ conversations, requestCount, nextCursor }`.
- `POST /api/conversations { accountId }` → чат (нав ё мавҷуда). `GET /api/conversations/:id` → ҳамсуҳбат, папка, `presence`, `canSend`.
- `GET /api/conversations/:id/messages?before=|around=` → `{ messages, nextCursor }`. `GET …/changes?since=version`. `GET …/media?cursor=`.
- `POST /api/conversations/:id/{accept,seen}` (Delivered бо канали зинда меравад), `DELETE /api/conversations/:id`.
- `POST /api/messages { conversationId, clientMessageId, body?, mediaId?, card?, replyToId? }` (мавҷуд, васеъ мешавад).
- `PATCH /api/messages/:id { body }`, `DELETE /api/messages/:id`, `PUT` ва `DELETE /api/messages/:id/reaction`.
- `POST /api/shares { card, accountIds, body?, key }` → `{ sent, failed }`. `GET /api/shares/people?q=&cursor=`.
- `POST /api/stories/:id/reply { body, clientMessageId }`.
- `GET /api/conversations/search?q=` → `{ conversations, messages }`.
- `GET /api/auth/me` → `unread.messages`. `PATCH /api/settings` → `activeStatus`.
- Ҳодисаҳо аз сервер: `message`, `message:changed`, `conversation`, `seen`, `delivered`, `typing`, `presence`. Аз браузер: `typing`, `watch` (ҳолати ҳамсуҳбати чати кушода).
- База: `Conversation.pairKey`, `ConversationParticipant.{acceptedAt,clearedSeq,deliveredSeq,seenSeq}`, `Message.{seq,version,replyToId,cardKind,cardId,editedAt,unsentAt}`, `MessageReaction`, `Account.lastActiveAt`, `Post.shareCount`, `Report.snapshot`, навъҳои нави enum.

## Files

| Кӣ          | Файл                                                                                                                                                                                                                                                       | Чаро                                  |
| ----------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------- |
| Ваҳоб       | `client/src/features/direct/`, `client/src/app/(app)/direct/`, `features/{profile,settings,notifications,search}/`, `server/src/services/{conversation,message,share,presence,card}.js` ва route/controller-ҳои онҳо                                       | кори асосӣ                            |
| Муҳаммадҷон | `features/interactions/{SharePost,PostActions}.tsx`, `features/stories/StoryViewer.tsx`, `features/shell/AppShell.tsx`, `features/posts/PostCard.tsx`, `server/src/services/{story,post,report,accountRemoval,media}.js`, `controllers/auth.controller.js` | Share, ҷавоб ба Story, шумора, шикоят |
| Муштарак    | `prisma/`, `server/src/{live,server}.js`, `server/src/media/{validate,probe,optimize}.js`, `routes/index.js`, `client/package.json`, `client/src/shared/i18n/errors.ts`                                                                                    | ҷадвал, канали зинда, овоз, пакет     |

## Tasks

- [x] T1 — Migration, `pairKey`, `seq`, ADR-0037 (чат ва папка) · AC: 009-AC1, 009-AC2 · files: prisma/, docs/adr/, server/tests/integration/009-schema.test.js
- [x] T2 — Сохтани чат, папка, рӯйхат, Accept, Delete, Block, Restrict · AC: 009-AC1–AC6, 009-AC9 · files: server/src/services/conversation.js, server/src/{routes,controllers}/conversation.*, server/tests/integration/009-chats.test.js
- [x] T3 — Паём: фиристодан, саҳифабандӣ, Reply, Reaction, таҳрир, Unsend · AC: 009-AC10, 009-AC12, 009-AC14–AC17 · files: server/src/services/message.js, server/src/{routes,controllers}/message.*, server/tests/integration/009-messages.test.js
- [x] T4 — Канали зинда: хонаҳо, паём, Seen, Delivered, Typing, шахси сеюм · AC: 009-AC11, 009-AC13, 009-AC29, 009-AC35 · files: server/src/live.js, server/tests/integration/009-live.test.js
- [x] T5 — Active Status ва Settings (005-T20) · AC: 009-AC30, 009-AC31, 005-AC33 · files: server/src/services/{presence,settings}.js, client/src/features/settings/, server/tests/integration/009-presence.test.js, e2e/005-settings.spec.js
- [x] T6 — Канал дар браузер: `socket.io-client`, пайвасти нав, паёмҳои аздастрафта, шумораи меню · AC: 009-AC7, 009-AC13 · files: client/package.json, client/src/features/direct/live.ts, server/src/controllers/auth.controller.js, e2e/009-live.spec.js
- [x] T7 — Экрани рӯйхат, дархостҳо, паёми нав, тугмаи «Паём» дар профил · AC: 009-AC1, 009-AC5–AC7, 009-AC9, 009-AC36 · files: client/src/features/direct/, client/src/app/(app)/direct/, client/src/features/profile/ProfileHeader.tsx, e2e/009-chats.spec.js
- [x] T8 — Экрани чат: паёмҳо, ҳолатҳо, Failed, Reply, Reaction, таҳрир, Unsend, Typing · AC: 009-AC10–AC17, 009-AC29, 009-AC30 · files: client/src/features/direct/, e2e/009-messages.spec.js
- [x] T9 — Ҷустуҷӯи чат ва паём · AC: 009-AC8 · files: server/src/services/search.js, client/src/features/direct/, server/tests/integration/009-search.test.js, e2e/009-chats.spec.js
- [x] T10 — Акс ва видео · AC: 009-AC18, 009-AC19 · files: client/src/features/direct/, server/tests/integration/009-files.test.js, e2e/009-files.spec.js
- [x] T11 — Voice Message · AC: 009-AC20, 009-AC21 · files: server/src/media/, client/src/features/direct/, server/tests/integration/009-voice.test.js, e2e/009-voice.spec.js
- [x] T12 — Кортҳо ва Share дар сервер, `shareCount` · AC: 009-AC22, 009-AC23, 009-AC25–AC27 · files: server/src/services/{card,share}.js, server/src/{routes,controllers}/share.*, server/tests/integration/009-share.test.js
- [x] T13 — Панели Share дар пост, Story ва профил, корт дар чат · AC: 009-AC22–AC27 · files: client/src/features/direct/SharePanel.tsx, client/src/features/{interactions,stories,profile}/, e2e/009-share.spec.js
- [x] T14 — Ҷавоб ба Story · AC: 009-AC28 · files: server/src/services/story.js, client/src/features/stories/StoryViewer.tsx, server/tests/integration/009-story-reply.test.js, e2e/009-share.spec.js
- [x] T15 — Chat Info ва Report · AC: 009-AC32, 009-AC33 · files: client/src/features/direct/ChatInfo.tsx, server/src/services/report.js, server/tests/integration/009-report.test.js, e2e/009-info.spec.js
- [x] T16 — Огоҳиномаи паём ва Story Reply · AC: 009-AC34 · files: server/src/services/{notify,notification}.js, client/src/features/notifications/, server/tests/integration/009-notifications.test.js, e2e/007-notifications.spec.js
- [x] T17 — Телефон, се забон, торик, клавиатура, роҳи Мадина ва Алӣ, specs ва evidence · AC: 009-AC35–AC37 · files: e2e/009-layout.spec.js, e2e/009-path.spec.js, specs/, changes/009-direct-sharing/evidence.md

## Coverage

| AC           | Вазифа         | Исбот                                                    |
| ------------ | -------------- | -------------------------------------------------------- |
| AC1–AC6, AC9 | T1, T2, T7     | integration ва e2e, барои AC1 ду дархости ҳамзамон       |
| AC7          | T6, T7         | e2e бо ду браузер                                        |
| AC8          | T9             | integration ва e2e                                       |
| AC10–AC17    | T3, T4, T6, T8 | integration ва e2e, барои AC12–AC13 қатъи шабака         |
| AC18, AC19   | T10            | integration ва e2e                                       |
| AC20, AC21   | T11            | integration, e2e бо микрофони сохтаи Chrome              |
| AC22–AC27    | T12, T13       | integration ва e2e, барои AC26 Unfollow баъди фиристодан |
| AC28         | T14            | integration ва e2e                                       |
| AC29–AC31    | T4, T5, T8     | integration ва e2e бо ду браузер                         |
| AC32, AC33   | T15            | integration ва e2e                                       |
| AC34         | T16            | integration ва e2e                                       |
| AC35         | T4, T17        | integration бо ҳисоби сеюм дар ҳар route ва дар канал    |
| AC36, AC37   | T7, T17        | e2e, скриншотҳо                                          |

## Risks

- `prisma/`, `live.js`, `media/` ва `client/package.json` муштараканд: пеш аз T1 ба Муҳаммадҷон гуфтан, баъди merge `npm run db:local`, `npx prisma generate` ва `npm install --prefix client`.
- Файлҳои `interactions/` ва `stories/` аз Муҳаммадҷонанд. Пеш аз T13 ва T14 розигии ӯ лозим аст.
- 010 (Reels) ҳамзамон меравад ва `media/`, `PostActions.tsx`-ро низ иваз карда метавонад: T12–T13-ро зуд ба `main` расонидан беҳтар аст.
- Чатҳои мавҷуда дар базаи маҳаллӣ (аз тест ё `npm run seed`) `pairKey` надоранд: migration онҳоро пур мекунад ва агар як ҷуфт ду чат дошта бошад, паёмҳоро ба чати кӯҳнатар мегузаронад.
- Санҷиши Voice Message дар Chrome-и худкор бо микрофони сохта аст. Микрофони воқеиро Ваҳоб як бор худаш месанҷад.

## Log

- 2026-12-25 — навишта шуд, тасдиқро интизор аст.
- 2026-12-25 — Ваҳоб spec ва нақшаро тасдиқ кард ва T1-ро сар кардан фармуд. Саволи розигии Муҳаммадҷон дар ҳамон дархост буд.
- 2026-12-25 — T1 тайёр: migration `20261225040000_direct`, ADR-0037, 5 тест. Ба ҷойи вақт рақам истифода шуд (D3, D5), `lastMessageAt` лозим нашуд. Дар `prisma/mock/{build,apply}.mjs` чатҳои намоишӣ `pairKey` гирифтанд, вагарна `npm run seed` чати дуюми ҳамон ҷуфтро месохт.
- 2026-12-25 — T2–T5, T9–T12, T14–T16 дар сервер тайёр. Фарқ аз нақша: ҷустуҷӯ `/api/conversations/search` аст, чун танҳо ба Direct дахл дорад; `/delivered` нест, браузер гирифтани паёмро дар худи канал тасдиқ мекунад. Тестҳои presence, search, files, story-reply, report ва notifications дар дохили `009-{chats,messages,live,share}.test.js` мебошанд.
- 2026-12-25 — T6–T8, T10–T17 дар браузер тайёр, дизайн мисли Instagram. Тестҳои канал дар `e2e/009-messages.spec.js`, овоз дар `009-files.spec.js`. Ислоҳ дар рафти санҷиш: баъди Delete саҳифа иваз намешуд, давомнокии овоз адади касрӣ мерафт, ҷаҳиш ба паёми ёфтшуда пеш аз омадани он мешуд.
