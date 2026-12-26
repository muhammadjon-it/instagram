# Профил, обуна ва махфият

Манбаъ: 003, 005. Рафтори ҷории система. Код: `client/src/features/profile/`, `server/src/services/{profile,profileContent,follow,people,restriction,access}.js`.

## API
| Суроға | Кор |
|---|---|
| `GET /api/profiles/by-username/:username`, `GET /api/profiles/:id` | профил мувофиқи ҳуқуқи бинанда |
| `PATCH /api/profiles/:id` | ном (64), тавсиф (150), то 5 пайванди http/https, акс, забон; танҳо соҳиб |
| `GET /api/profiles/:id/followers`, `/following` | рӯйхат, `?q=` ҷустуҷӯ, `?cursor=` саҳифаи баъдӣ |
| `GET /api/profiles/:id/content/posts` ё `/reels` | шабака: аввал маҳкамшудаҳо, баъд аз нав ба кӯҳна. Reel дар `/posts` танҳо бо Share to Feed (`specs/reels.md`) |
| `PUT` ё `DELETE /api/profiles/:id/pins/:kind/:itemId` | маҳкам кардан, ҷамъан то 3 (`PIN_LIMIT`) |
| `PATCH /api/profiles/:id/restriction` | `blocked`, `restricted`, `mutedPosts`, `mutedStories` |
| `GET /api/profiles/blocked` | ҳисобҳои бастаи худам |
| `POST /api/follows`, `DELETE /api/follows/:id` | обуна ё дархост; бекор ё бозпас гирифтан |
| `GET /api/follows/requests`, `PATCH /api/follows/decision` | дархостҳо; қабул ё рад |
| `DELETE /api/follows/followers/:id` | хориҷи обуначӣ |
| `PATCH /api/accounts/:id/visibility` | Public ⇄ Private |

## Қоидаҳо
- Public: обуна фавран. Private: `PENDING` то қабул, шумора зиёд намешавад. Такрори обуна сатри дуюм намесозад.
- Private → Public ҳамаи дархостҳоро қабул мекунад, Public → Private обуначиёнро нигоҳ медорад. Дар интерфейс тасдиқ ҳатмист. Business танҳо Public аст.
- Ҳар оғоз ва қатъи обуна дар `FollowEvent` сабт мешавад. Обунаро танҳо бо `services/followLog.js` қабул ё нест кунед (`specs/business.md`).
- Бегона дар профили пӯшида танҳо акс, ном, тавсиф ва шумораҳоро мебинад. Рӯйхатҳо ва мавод 403.
- Block обунаро аз ҳар ду тараф қатъ мекунад. Барои басташуда ҳисоб 404 аст, акс, нашр ва паёми дунафара баста. Бандкунанда танҳо номро бо Unblock мебинад. Unblock обунаро барнамегардонад.
- Block ҳардуро аз рӯйхатҳои Close Friends-и ҳамдигар мегирад, Unblock барнамегардонад.
- Аватар бо ҳалқа Story-ро мекушояд. Highlights дар байни сарлавҳа ва шабака меистанд (`specs/stories.md`).
- Профили худ: «Таҳрири профил» (`/accounts/edit`) ва «Дидани бойгонӣ» (`/archive/stories`). Менюи танзимот: QR-код, огоҳиномаҳо, танзимот, мубодила, баромадан. Махфият ва ҳисобҳои басташуда дар `/settings/privacy`, дархостҳои обуна дар худи профил, вақте ҳастанд.
- Таҳрири профил саҳифа аст: акс фавран сабт мешавад, сайт, тавсиф ва ном бо тугма, ки танҳо баъди тағйир фаъол аст.
- Дастрасӣ ба мавод танҳо дар `access.js` ҳал мешавад: Public/Private, обуна ва Block.
- Ҳисоби хомӯш ё дар интизори ҳазф барои дигарон 404 аст ва дар рӯйхатҳо ва шумораҳо нест (`specs/account-security.md`).
- Обуна, намоёнӣ ва Block сатри ҳисобро қулф мекунанд, пас амалҳои ҳамзамон ҳолати нодуруст намемонанд.

## Барои қисмҳои дигар
- Ҷадвали `Restriction`: Restrict-ро 006 (шарҳ) ва 009 (паём), Mute-ро 004 (лента) ва 008 (навори Stories) мехонанд.
- `<Avatar name mediaId>` акси профилро нишон медиҳад.

## Тӯр, мусиқӣ ва қайдҳо (019)
- `PUT /api/profiles/:id/grid {ids}` тартиби дастии бахши Posts, `DELETE` ба тартиби сана бармегардонад. Маҳкамшудаҳо ҳамеша аввал. Пости нав то ҷобаҷо кардан болои тартиби дастӣ меояд. Сана ва лентаҳо тағйир намеёбанд (`Profile.gridOrder`).
- `PATCH /api/profiles/:id {song: {id, startMs} | null}`: порча то 30 сония, танҳо баъди пахш. Садои дастнорас дар профил нишон дода намешавад.
- `tagPolicy` (`EVERYONE`, `FOLLOWING`, `NOBODY`) ва `tagApproval` дар `/api/settings`. Қайди беиҷозат 409 `TAG_NOT_ALLOWED`, @mention дар матн бе огоҳинома мемонад. Қоида танҳо дар `services/tagPolicy.js`.
- `GET /api/profiles/:id/tagged?waiting=1` танҳо барои соҳиб. `PATCH /api/posts/:id/people/me {approved, onGrid}`, `DELETE` қайдро мегирад, `DELETE /api/stories/:id/mentions/me` аз Story.
