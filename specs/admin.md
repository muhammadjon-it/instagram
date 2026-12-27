# Панели admin

Манбаъ: 043. Рафтори ҷории система. Код: `client/src/features/admin/`, `server/src/services/admin*.js`, `server/src/middleware/admin.js`.

## Ҳуқуқ

- Як ҳисоби алоҳида бо номи `admin`, `role = ADMIN`. `npm run admin` онро месозад ё паролашро иваз мекунад ва ҳамаи admin-ҳои дигарро корбари оддӣ мекунад. `npm run admin -- --render` ҳамонро дар базаи Render мекунад.
- Admin барои ҳама ноаён аст: `visibleAccount` ва `isVisible` (`services/accountState.js`) `role = USER` мехоҳанд. Дар select-и нав барои `isVisible` ҳам `state` ва ҳам `role` лозим аст, дар SQL-и хом низ.
- Ғайр аз панел чизе надорад: `keepAdminOut` ҳамаи API-и дигарро бо 403 мебандад (танҳо `GET /media` кушода аст), Socket.IO ҳам баста аст, ва дар ҳар суроға танҳо панел мебарояд.
- Сервер нақшро дар ҳар дархости `/api/admin/*` аз база мехонад, дигарон 403 мегиранд. `/admin` барои онҳо «ёфт нашуд» аст.

## API

| Суроға                                               | Кор                                       |
| ---------------------------------------------------- | ----------------------------------------- |
| `PATCH /api/admin/language`                          | забони панел                              |
| `GET /api/admin/stats`                               | рақамҳо ва шикоятҳои 7 рӯз                |
| `GET /api/admin/reports?status=&type=&reason=&page=` | шикоятҳо, ҳар мавод як сатр               |
| `GET`, `POST /api/admin/reports/:kind/:targetId`     | мавод; қарор `DISMISS`, `HIDE`, `RESTORE` |
| `GET /api/admin/users?q=&banned=&cursor=`            | корбарон, бе почта ва рақам               |
| `POST /api/admin/users/:id/ban`, `/unban`            | бастан бо сабаб; кушодан                  |
| `GET /api/admin/actions?cursor=`                     | журнал                                    |
| `GET /api/admin/media/:id`                           | файли танҳо маводи шикоятшуда             |

Хатоҳо: `409 REPORT_RESOLVED` (admin-и дигар зудтар буд), `403 ACCOUNT_BANNED` ҳангоми вуруд бо пароли дуруст.

## Қарорҳо

- Пинҳон кардан: ҳолати `HIDDEN`, мавод барои ҳама меравад, муаллиф огоҳиномаи `CONTENT_REMOVED` бо сабаб мегирад. Барқарор кардан ҳолати пештараро бармегардонад.
- Паёми пинҳоншуда барои ҳарду нест мешавад ва барнамегардад. Аз чат танҳо ҳамон паём намоён аст.
- Бастан: ҳолати `BANNED`, ҳамаи сессияҳо қатъ мешаванд. Худ ва admin-и дигарро бастан мумкин нест.
- Ҳар қарор дар `AdminAction` бо номҳо мемонад, ҳатто баъди ҳазфи ҳисоб.
- Рӯйхати нави пост ё шарҳ бояд танҳо `PUBLISHED` ё `VISIBLE`-ро гирад, вагарна маводи пинҳон он ҷо мебарояд.
