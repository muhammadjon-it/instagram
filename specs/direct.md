# Direct

Манбаъ: 009, ADR-0037. Рафтори ҷории система. Код: `client/src/features/direct/`, `server/src/services/{conversation,message,chatRows,presence,card}.js`, `server/src/live.js`.

## Чат ва папка

- Ду ҳисоб танҳо як чат доранд: `Conversation.pairKey` дар база ягона аст. Чати бе паём дар рӯйхат нест.
- Папка сабт намешавад, ҳангоми хондан ҳисоб мешавад: Restrict → Requests; қабулшуда ё қабулкунанда фиристандаро Follow мекунад → Chats; вагарна Requests.
- Дархосте, ки калимаи Hidden Words дорад (`Message.flagged`), дар папкаи `hidden` аст: `/direct/requests/hidden`, пайвандаш дар Requests бо шумора (`specs/explore.md`).
- Дархост: Accept, Delete, Block. То Accept хондан Seen намефиристад, ҷавоб ва овоз баста аст.
- Block, ҳисоби хомӯш ё ҳазфшуда: паёми нав намеравад, сабаб гуфта намешавад, таърих мемонад.
- «Нест кардани чат» таърихро танҳо барои худи корбар пок мекунад (`clearedSeq`). Он дар «•••»-и сатри рӯйхат ва дар Chat Info аст, баъди тасдиқ. Паёми нав чатро бе таърихи пешина бармегардонад.
- Рақами Messages дар меню — шумораи чатҳои нохондаи Chats (`unread.messages` дар `GET /api/auth/me`).

## Паём

- Матн 1–1000 аломат, акс (20 МБ), видео (500 МБ, 10 дақиқа), овоз (60 сония) ё корт. Матн ҳеҷ гоҳ HTML намешавад.
- Тартиб бо `seq` аст, на бо вақт. `version` ҳангоми ҳар тағйир зиёд мешавад: баъди қатъи шабака `GET …/changes?since=` ҳама чизи аздастрафтаро медиҳад.
- Ҳолатҳо: Sending, Sent, Delivered, Seen, Failed. Такрор бо ҳамон `clientMessageId` меравад, пас нусха намешавад.
- Таҳрир то 15 дақиқа. Unsend дар ҳар вақт: матн, файл, корт, emoji ва огоҳинома барои ҳарду нест мешаванд, сатри холӣ танҳо дар база мемонад.
- Ҳар кас дар як паём як emoji. Reply ба паёми аслӣ мебарад.
- Матни навишташуда дар `sessionStorage` мемонад. Паёми Failed баъди пӯшидани саҳифа гум мешавад.

## Овоз

- Браузер WebM, OGG ё MP4 сабт мекунад, сервер онро бо FFmpeg ба M4A мегардонад (`message-voice`). Микрофон танҳо ҳангоми сабт кушода аст.

## Канали зинда

- Паём бо HTTP меравад, Socket.IO танҳо хабар медиҳад. Ҳар ҳисоб хонаи `account:<id>` дорад.
- Аз сервер: `message`, `message:changed`, `conversation`, `seen`, `delivered`, `typing`, `presence`. Аз браузер: `typing`, `watch` (чати кушода).
- «Менависад…» баъди 5 сония хомӯшӣ меравад. Online баъди 1 дақиқаи баромадан ба вақти охирин мегузарад.
- Active Status танҳо вақте намоён аст, ки ҳарду онро фаъол доранд ва ҳамсуҳбат корбарро Follow мекунад ё чат қабул шудааст. Restrict онро, Seen ва Typing-ро пинҳон мекунад.

## API

| Дархост | Кор |
|---|---|
| `GET /api/conversations?folder=&cursor=`, `GET …/search?q=` | рӯйхат, ҷустуҷӯ бо се навишт |
| `POST /api/conversations`, `GET`, `DELETE /api/conversations/:id` | кушодан, як чат, пок кардан |
| `GET /api/conversations/:id/{messages,changes,media}` | паёмҳо (`before`, `around`), тағйирҳо, файлҳо |
| `POST /api/conversations/:id/{accept,seen}` | қабул, хонда шуд |
| `POST /api/messages`, `PATCH`, `DELETE /api/messages/:id` | фиристодан, таҳрир, Unsend |
| `PUT`, `DELETE /api/messages/:id/reaction` | emoji |

Ҳар дархост ва ҳар ҳодиса иштирокчиро месанҷад. Барои шахси сеюм ҷавоб 404 аст, мисли чати вуҷуднадошта.

## Экран

- Мисли Instagram: рӯйхат 398px, дар 768–1199px 300px; чат; Chat Info 340px. Дар телефон рӯйхат ва чат саҳифаҳои алоҳидаанд, дар чати кушода менюи поён нест.
- `/direct`, `/direct/requests`, `/direct/t/<id>`. `?m=<seq>` ба паёми ёфтшуда мебарад.
- Chat Info: профил, аксу видео, Restrict, Report, Block, нест кардани чат. Report нусхаи паёмро дар `Report.snapshot` нигоҳ медорад.

## Ҳанӯз нест

Mute, Pin, мавзӯъ ва Notes (013), гурӯҳ ва занг (014).
