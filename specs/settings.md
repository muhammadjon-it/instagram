# Танзимот, More ва чанд ҳисоб

Манбаъ: 005. Рафтори ҷории система. Код: `client/src/features/settings/`, `server/src/services/{settings,accountList,dataExport}.js`.

## Саҳифаҳо
- `/settings` рӯйхати бахшҳо бо ҷустуҷӯ аст, ҳар бахш суроғаи худро дорад: `edit-profile` (суроғааш `/accounts/edit`), `password`, `two-factor`, `sessions`, `privacy`, `close-friends` (`specs/stories.md`), `content` (`specs/explore.md`), `notifications`, `activity`, `history` (`specs/reels.md`), `language`, `appearance`, `business` (`specs/business.md`), `data`, `account`. Бахши нав: `sections.ts`, `SettingsSection.tsx` ва `messages.ts`.
- Аз 768px рӯйхат дар чап ва мундариҷа (610px) дар рост. Дар телефон рӯйхат, баъд саҳифаи бахш бо Бозгашт.
- Амният: `specs/account-security.md`.

## API
| Суроға | Кор |
|---|---|
| `GET`, `PATCH /api/settings` | `theme` (LIGHT, DARK, SYSTEM), `language`, `timeZone` (номи IANA ё `null`: мисли браузер) |
| `GET /api/settings/activity/:kind?cursor=` | `likes` ё `comments`-и худи корбар, аз нав ба кӯҳна, 20-тоӣ |
| `POST /api/settings/problems` | Report a Problem, 1–1000 аломат |
| `POST /api/settings/export` | бо парол; `{ parts }`, иҷозат 10 дақиқа |
| `GET /api/settings/export/:part` | ZIP, ҳар қисм то 2 ГБ |
| `GET /api/auth/accounts`, `POST /api/auth/switch` | ҳисобҳои ҳамин браузер ва гузариш |

## Қоидаҳо
- Намуд пеш аз кашидани саҳифа маълум аст: сервер `data-theme`-ро дар `<html>` менависад (ҳисоб, баъд cookie `ig_theme`). Барои ҳамин дурахши сафед нест. Аввал Light.
- Интихоб фавран намоён мешавад. Агар сабт нашавад, ҳолати пешина бо паёми хато бармегардад.
- Санаҳо аз рӯйи минтақаи ҳисоб: `formatDate(date, locale, timeZone)`, `formatDateTime`, `formatAgo`.
- Active Status дар бахши махфият: хомӯш бошад, корбар низ ҳолати дигаронро намебинад (`specs/direct.md`).
- Your Activity: лайкҳои пост ва Reel ва шарҳҳои худи корбар, ҳар сатр ба мавод мебарад. Барои маводи дастнорас сервер на акс, на матн ва на номи муаллифро медиҳад, танҳо сатри «Ин пост дастнорас аст» мемонад.
- Ҳазфи ниҳоии ҳисоб шарҳ (бо ҷавобҳои зери он), лайк, бознашр, захира, маҷмӯа ва шикоятҳои ӯро низ мебарад (`accountRemoval.js`).
- Архив маълумоти худи корбар ва файлҳои ӯро дорад. Шарҳҳо, бознашрҳо, захираҳо бо номи маҷмӯа, Stories бо элементҳо, Highlights, Close Friends ва ҷавобҳои худи ӯ низ ҳастанд, номи тамошобинон не. Матни паёми дигарон, парол, рамзҳо ва токенҳо дохил намешаванд.

## More
Забон, Захирашуда, Бойгонӣ, Settings, Your Activity, Light/Dark, Report a Problem, Switch Accounts, Log Out. Дар телефон дар саҳифаи профил.

## Чанд ҳисоб
- Дар як браузер то 5 ҳисоб (cookie `ig_accounts`, HttpOnly). Илова бо ду роҳ: вуруд бо парол ва 2FA-и он, ё сохтани аккаунти нав дар ҳамон равзана (`POST /api/auth/signup/verify` бо `add: true`). Ҳисоби пешина дар рӯйхат мемонад. Гузариш бе парол.
- Агар сессияи он баста ё тамом шуда бошад: `ACCOUNT_SIGNED_OUT`, парол аз нав пурсида мешавад.
- Log Out бо чанд ҳисоб мепурсад: танҳо ҳамин (ба ҳисоби боқимонда мегузарад) ё ҳама.
- Баъди иваз саҳифа пурра аз нав кушода мешавад, варақаҳои дигар низ (`BroadcastChannel`).
- Ҳисоби хомӯш ё ҳазфшуда сессияҳояшро мебандад ва саҳифаи вурудро мекушояд. Ҳисобҳои дигари браузер он ҷо намоён нестанд, барои онҳо аз нав ворид шудан лозим аст.
