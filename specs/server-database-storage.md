# Сервер, база ва анбори файл

Манбаъ: 001. Рафтори ҷории система.

## Дастрасӣ

- Ҳар route сессия мехоҳад. Кушода танҳо `/health` ва `/api/auth` мебошанд (`specs/auth.md`). Route-и кушода дар `routes/index.js` болои `requireAuth` меистад.
- `actorId` танҳо аз `server/src/middleware/auth.js` меояд. Он онро аз сессияи cookie мегирад.
- Маводи Private-ро танҳо соҳиб ва обуначии қабулшуда мебинад. Файл танҳо тавассути маводи дастрас кушода мешавад.
- Маводи махфӣ ва мавҷуднабуда якхела `403` медиҳанд.
- `passwordHash` ҳеҷ гоҳ ба ҷавоб намеравад. `email` ва `language`-ро танҳо соҳиб мебинад. Санаи таваллуд дар ягон ҷавоб нест.

## Файлҳо

1. `POST /api/uploads/init` — `{ kind, mimeType, byteSize, durationMs? }`.
2. `PUT /api/uploads/:id/content` — байтҳои файл. Навъ ва давомнокӣ аз худи файл санҷида мешаванд.
3. `POST /api/uploads/:id/complete` — ба навбати фишурдан. `GET /api/uploads/:id` ҳолат, `POST /api/uploads/:id/retry` такрор.
4. `GET /api/media/:id` — файл баъди санҷиши ҳуқуқ, `no-store`. Ба `Range` бо `206` ҷавоб медиҳад.

Файли пост, Reel, муқова ва аудио бе қадами 3 меравад: `POST /api/posts`, `/api/reels` ё `/api/audio` онро худаш ба навбат мегузорад. Тартиб ва буриш дар `Media { position, cropX, cropY, cropZoom }`, таносуб дар `Post.aspect` (`specs/posts.md`). Ҳазфи пост сатрҳо ва файлҳояшро низ нест мекунад. Ҳадди вақти боргузорӣ 2 соат аст.

Акс ба WebP, видео ба MP4 (H.264), аудио ба M4A фишурда мешавад. Агар нусха хурдтар нашавад, асл истифода мешавад. Файли буридашуда ҳамеша нусха дорад, вагарна қисми пинҳонкарда дастрас мемонад (ADR-0032).

## Ҳолатҳо

`PROCESSING → PUBLISHED | FAILED`, `FAILED → PROCESSING` бо Retry, `PUBLISHED ↔ ARCHIVED` (вақти нашр ҳамон мемонад). Нашр худкор PUBLISHED мешавад, вақте ҳамаи файлҳояш тайёранд. 24 соати Story аз ҳамин лаҳза ҳисоб мешавад (`specs/stories.md`). Навбат баъди бозоғозии сервер ё қатъи база худкор давом мекунад. Карусел то файли охирини ноком FAILED мемонад.

## Такрор

- `uploads/init`, `posts`, `stories`, `reels` бе `Idempotency-Key` `400` медиҳанд.
- `Idempotency-Key`: ҷавоб 24 соат барои ҳамон ҳисоб нигоҳ дошта мешавад. Ҳамон калид бо дархости дигар `422` медиҳад.
- Паём: `clientMessageId`.

## Паёми зинда

Паём бо `POST /api/messages` меравад, канал (`specs/auth.md`) танҳо хабар медиҳад. Рӯйдодҳо: `specs/direct.md`.

## Хато

`{ code, messageKey, fieldErrors?, retryAfterSeconds?, requestId }`. `retryAfterSeconds` бо `429` меояд. Хатои дохилӣ ба корбар нишон дода намешавад.
