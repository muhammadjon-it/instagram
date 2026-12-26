# Гузоштан ба интернет: Render ва Neon

Render сайт ва серверро нигоҳ медорад, Neon базаро. Ҳарду дар нақшаи бепул.

## Чӣ тавр сохта шудааст

- **Як хидмат.** `deploy/start.mjs` сервери веб ва API-ро якҷоя сар мекунад. API дар дохил (порти 4000) мемонад, берун танҳо сайт дида мешавад.
- **Файлҳо дар база.** Диски Render-и бепул баъди хоб ё нашри нав холӣ мешавад. Барои ҳамин ҳар акс ва видео дар ҷадвали `StoredFile` нусха дорад ва ҳангоми лозим шудан бармегардад (`server/src/media/databaseStorage.js`). Дар компютери худ файлҳо, мисли пештара, танҳо дар `var/media` мемонанд.
- **База.** `deploy/prepare.mjs` ҳангоми build ҷадвалҳо ва оҳангҳои худи лоиҳаро мегузорад. Аккаунтҳои `ali`, `vali`, `madina` ба интернет намераванд, чунки пароли онҳо дар GitHub навишта шудааст.
- **Суроғаи меҳмон.** Дар Render он аз `cf-connecting-ip` гирифта мешавад, то ҳадди кӯшишҳои вуруд ҳамаро якҷоя набандад.

## База: ҳоло Render, баъд Neon

`render.yaml` базаи бепули Render-ро (`insta-db`) месозад ва суроғаашро худаш ба сайт мепайвандад. Он **баъди 30 рӯз баста мешавад**. Барои муддати дароз Neon лозим аст: дар `render.yaml` сатри `fromDatabase`-ро ба `sync: false` иваз кунед ва суроғаи Neon-ро дар Render гузоред.

## Neon

1. New Project: ном `instagram`, регион **Europe (Frankfurt)**.
2. Connect → **Connection pooling-ро хомӯш кунед** → суроғаро нусха гиред. Дар он `-pooler` набояд бошад.
3. Ба охираш `&connect_timeout=30` илова кунед.

## Render

Роҳи осон: https://render.com/deploy?repo=https://github.com/muhammadjon-it/instagram — `render.yaml` ҳамаро худаш пур мекунад, танҳо калидҳо мемонанд. Дастӣ:

New → Web Service → **Public Git Repository** → `https://github.com/muhammadjon-it/instagram`

| Майдон            | Қимат                  |
| ----------------- | ---------------------- |
| Language          | Node                   |
| Branch            | `main`                 |
| Region            | Frankfurt (EU Central) |
| Build Command     | `npm run deploy:build` |
| Start Command     | `npm run deploy:start` |
| Instance Type     | Free                   |
| Health Check Path | `/login`               |

Environment Variables. Қиматҳоро танҳо дар Render нависед, на дар чат ва на дар GitHub:

| Ном                                            | Аз куҷо                                     |
| ---------------------------------------------- | ------------------------------------------- |
| `DATABASE_URL`                                 | суроғаи Neon                                |
| `TOTP_KEY`                                     | тугмаи Generate. Баъд иваз накунед          |
| `SMTP_URL`, `MAIL_FROM`                        | поён, «Почта»                               |
| `ZUDSMS_LOGIN`, `ZUDSMS_HASH`, `ZUDSMS_SENDER` | аз `.env`                                   |
| `ICE_SERVERS`                                  | `[{"urls":"stun:stun.l.google.com:19302"}]` |

`APP_ORIGIN` лозим нест: суроғаро худи Render медиҳад. Агар домени худ пайваст шавад, онро бо `https://` нависед.

Хидмате, ки аз Public Git Repository сохта шудааст, баъди push худаш нав намешавад: Manual Deploy → Deploy latest commit.

## Почта

Render-и бепул портҳои 25, 465 ва 587-ро мебандад, пас Gmail рост кор намекунад. Роҳ: хидмати почта бо порти 2525, масалан Brevo (то 300 мактуб дар як рӯз). Код иваз намешавад, танҳо `SMTP_URL`. Аз Render ҳанӯз санҷида нашудааст.

## Ҳадҳои нақшаи бепул

- Баъди 15 дақиқаи бекорӣ сайт мехобад, кушодани аввал тақрибан як дақиқа мегирад.
- Neon: 1 ГБ барои ҳама, аз ҷумла аксу видео, ва 5 ГБ трафик дар як моҳ. Пур шуд: боркунии нав кор намекунад.
- Видео оҳиста коркард мешавад, чунки процессор суст аст.
- Эфири зинда (015) кор намекунад: Render порти UDP намедиҳад. Занг бе сервери TURN на дар ҳамаи шабакаҳо пайваст мешавад.
