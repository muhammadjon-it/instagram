# Design TZ — Instagram-like Social Web App

## 1. Мақсад

Сохтани клони таълимии Instagram барои имтиҳон. Интерфейс бояд то ҳадди имкон ба Instagram монанд бошад: layout, рангҳо, ҷойгиршавии менюҳо, тугмаҳо, card-ҳо ва рафтори экранҳо мисли Instagram. Ин лоиҳа барои омӯзиш ва имтиҳон аст, на барои нашри тиҷоратӣ.

Ин ҳуҷҷат барои AI design/code generator навишта шудааст. Ҳамаи экранҳо бояд бо маълумоти demo, ҳолатҳои loading, empty, error, no permission ва offline сохта шаванд.

## 2. Забони визуалӣ

- Услуб: Instagram Web/App clone, minimal, mobile-first, content-first.
Рангҳои Light ва Dark 24.12.2026 аз CSS-и instagram.com гирифта шудаанд.

- Заминаи Light: `#FFFFFF`, сатҳи дуюм `#F3F5F7`, border `#DBDFE4`.
- Матни асосӣ: `#0C1014`, матни дуюм `#6A717A`.
- Ранги primary (тугмаҳо): кабуд `#4A5DF9`.
- Gradient-и `#833AB4`, `#E1306C`, `#FD1D1D`, `#FCAF45` танҳо барои лого ва ҳалқаи Story.
- Success: `#16A34A`, danger: `#ED4956`, warning: `#D97706`.
- Radius: card ва input `16px`, button дар вуруд ва сабти ном `22px` (баландӣ `44px`), дар дохили барнома `8px` (баландӣ `32px`), дар Profile `12px` (баландӣ `44px`), avatar `999px`.
- Соя: хеле нарм, бе card-ҳои вазнини 3D.
- Font: Inter ё системаи `ui-sans-serif`.
- Иконкаҳо: шаклҳои монанди Instagram, stroke 1.8px (дар меню 2px), бо tooltip дар веб.
- Dark mode: background `#0C1014`, surface `#25292E`, равзана `#212328`, border `#2B3036`, text `#F8F9F9`, матни дуюм `#A2AAB4`.
- Нишони нохонда: `#FF3040`.

## 3. Layout-и умумӣ

### Desktop, аз 1200px

Андозаҳо 24.12.2026 дар instagram.com чен шудаанд.

- Sidebar-и собити чап `72px` бо иконкаҳои `24px`, баландии банд `56px`, radius `12px`. Ҳангоми бурдани муш ё фокуси клавиатура то `238px` болои content васеъ мешавад ва номҳоро (`16px`) нишон медиҳад.
- Банди фаъол: иконкаи пур ва номи ғафс. Банди зери муш: заминаи хокистарии нарм.
- Тартиб: лого, Home, Reels, Messages, Search, Notifications, Create, Profile, дар поён More. Дар аккаунти профессионалии Instagram ба ҷойи Create банди «Панель» ва зери Profile гурӯҳи «Сохтани нав» аст (барои 011).
- Story rail то `610px`, пости лента `470px`.
- Панели рости `319px` бо profile ва suggestions.
- Шумораи нохонда: доираи сурх дар кунҷи иконка.
- Header-и content sticky.
- Grid-и Explore ва Profile бо 4 сутун.

### Tablet, 768–1199px

- Sidebar мисли desktop.
- Панели рост пинҳон.
- Content max-width `680px`.

### Mobile, 360–767px

- Sidebar ба bottom navigation мегузарад: баландӣ `50px`, иконкаҳо `24px`, тартиб Home, Search, Reels, Create, Messages, Profile. Дар боло лого ва Notifications.
- Header compact.
- Content full width.
- Stories horizontal scroll.
- Comments, Share ва Filters ҳамчун bottom sheet.
- Ҳамаи target-ҳои touch ҳадди ақал `44px`.

## 4. Ранг ва компонентҳо

- Primary button кабуд, матни сафед. Дар вуруд то пур шудани майдонҳо камранг ва ғайрифаъол, дар сабти ном ҳамеша фаъол.
- Secondary button: заминаи `#F0F2F5` бе border, матни сиёҳ. Дар саҳифаи вуруд transparent, «Сохтани аккаунти нав» бо border ва матни кабуд. Аз 1200px саҳифа ним ба ним аст, матн болои тасвир.
- Danger button сурх танҳо барои Delete/Block/Report.
- Input height `60px` дар вуруд ва сабти ном, `44px` дар ҷойҳои дигар, focus ring бо primary.
- Skeleton бо gradient-и нарм.
- Toast барои success/error.
- Modal дар desktop centered: `680px`, radius тақрибан `28px`, сарлавҳа дар боло, ✕ дар кунҷи рости экран, заминаи торик. Дар mobile bottom sheet.
- Confirm dialog барои Delete, Unsend, Logout all devices ва Delete Account.

## 5. Саҳифаҳо

### Authentication

- Login бо username ва password.
- Create Account як саҳифаи дароз аст: почта, парол, санаи таваллуд (рӯз, моҳ, сол), номи пурра, номи корбар. Дар поён «Фиристодан» ва «Ман аллакай аккаунт дорам». Баъд тасдиқи почта.
- Forgot Password.
- 2FA бо Email ё Google Authenticator.
- Backup Codes.
- Desktop split layout: чап лого ва тасвир, рост форма. Mobile single column. Тартиб: майдонҳо, «Ворид шудан», «Паролро фаромӯш кардед?», «Сохтани аккаунт». Тасвирҳои Instagram нусхабардорӣ намешаванд, тасвири худамон.

### Home Feed

- Sidebar: тартиб дар боби 3.
- Story rail дар боло.
- Post card бо avatar, username, timestamp, media, Like, Comment, Repost, Share, Save.
- Carousel то 20 файл бо counter ва dots.
- Tabs: For You, Following, Favorites.
- Infinite scroll, skeleton, retry ва empty state.

### Create

- Desktop: modal `680 × 724px`, иконка, матни «Акс ва видеоро ба ин ҷо кашед» ва тугмаи «Аз компютер интихоб кунед».
- Mobile: менюи хурди `200px` болои тугмаи +, ҳар банд бо ном ва иконка.

### Search

- Майдони ҷустуҷӯ дар болои саҳифаи Explore (`590px`, баландӣ `40px`, капсула) бо debounce. Панели паҳлуӣ нест.
- Tabs: Top, Accounts, Posts, Reels, Tags, Places, Audio.
- Recent searches, Clear all ва no results.

### Explore

- Шабака бо 4 сутун дар desktop: ҳар банд `263 × 350px` (3:4), фосила `1px`, паҳнои умумӣ `1055px`. Нишони намуд дар кунҷи рости боло.
- Hover overlay бо likes/comments.
- Filter chips ва category tabs.
- Post modal бо Next/Previous.
- For You, Trending ва Reels.

### Reels

- Видеои амудӣ дар марказ, `488 × 868px` дар экрани `900px`, тугмаҳои «пешина» ва «навбатӣ» (`44px`, доира) дар рост.
- Дар рости видео: Like, Comment, Repost, Share, Save, More ва аудио, иконкаҳо `24px`, қадам `64px`, шумора дар зер.
- Bottom metadata: avatar, Follow, caption, audio.
- Tabs: For You, Following, Friends.
- Keyboard controls desktop ва swipe controls mobile.

### Direct

- Chat list бо unread badge, паҳно тақрибан `400px`: номи аккаунт, ҷустуҷӯ (`40px`, капсула), Notes, рӯйхат бо аватари `56px` ва қадами `72px`.
- Conversation panel. То интихоби чат: иконка, «Паёмҳои шумо» ва тугмаи «Фиристодани паём».
- Message bubble, reply preview, emoji reaction, edit, unsend.
- Image/video/voice message preview.
- Message Requests.
- Group Chat.
- Audio/Video Call screen бо permission state.

### Stories

- Story viewer fullscreen бо progress bars.
- Next/Previous, pause, mute, reply ва like.
- Close Friends бо green indicator.
- Archive ва Highlights.
- Poll, Questions, Slider, Link ва Stickers.

### Profile

- Header `680px`: avatar `150px`, дар mobile `77px`, username, bio, links ва ду тугма дар як қатор. Highlights `85px`.
- Шабака бо 4 сутун, банди `263 × 350px`. Дар mobile 3 сутун.
- Stats: posts, followers, following.
- Tabs: Posts, Reels, Saved, Tagged.
- Edit Profile, Share Profile, QR.
- Private profile locked state.
- Business dashboard entry.

### Notifications

- Tabs All, Following ва Requests.
- Desktop: панели паҳлуии `460px` бо ✕. Mobile: саҳифаи пурра. Филтрҳо капсулаи `32px`. Гурӯҳҳо аз рӯйи вақт.
- Notification rows бо avatar, message, timestamp ва action.
- Read/unread state.
- Mark all as read.

### Settings

- Desktop: рӯйхати бахшҳо дар чап бо ҷустуҷӯ, мундариҷа `610px` дар рост. Майдонҳо radius `12px`.
- Account, Privacy, Security, Notifications, Language, Appearance, Content Preferences.
- Language selector: тоҷикӣ, русӣ, English.
- Light/Dark/System.
- Login Activity, 2FA, Backup Codes, Blocked Accounts.
- Deactivate/Delete account.

## 6. UX-и муҳим

- Like фавран optimistic мешавад ва ҳангоми хатои сервер rollback мешавад.
- Follow ҳолатҳои Follow, Requested ва Following дорад.
- Private content пеш аз render permission мегирад.
- Пайванди share иҷозаи нав намедиҳад.
- Offline banner дар боло нишон дода мешавад.
- Ҳангоми loading layout ҷаҳиш намекунад.
- Ҳар form validation message-и равшан дорад.
- Keyboard navigation ва visible focus ҳатмӣ аст.
- Ҳамаи матнҳо аз translation dictionary меоянд.

## 7. Accessibility

- Контраст WCAG AA.
- Alt text барои тасвирҳо.
- Label барои ҳар input.
- `aria-label` барои icon button.
- Escape барои бастани modal.
- Focus trap дар dialog.
- Reduced motion дастгирӣ мешавад.

## 8. AI generator rules

- Аввал design system ва component library-и монанди Instagram соз.
- Баъд layout-и desktop, tablet ва mobile-ро соз.
- Ҳамаи экранҳоро бо route-ҳои воқеӣ ва state-и demo пайваст кун.
- Component-ҳои такрориро дубора нанавис.
- Саҳифаҳои incomplete, placeholder-и холӣ ё тугмаҳои бе амал насоз.
- Барои ҳар экран loading, empty, error, permission denied ва offline state илова кун.
- Барои ин имтиҳони дохилӣ layout, logo placement, рангҳо, spacing ва icon behavior-ро ба Instagram наздиктарин соз.
- Номи лоиҳа дар муҳити имтиҳонӣ Instagram мемонад. Дар production ин бренд бе иҷозат истифода намешавад.

## 9. Deliverables

- Design tokens.
- Responsive component library.
- Ҳамаи саҳифаҳои номбаршуда.
- Light ва Dark mode.
- Се забон.
- Keyboard/accessibility states.
- Prototype-и кликабел.
- Screenshot барои desktop `1440x900`, tablet `1024x768` ва mobile `390x844`.

## 10. Дизайни худамон

Муҳаммадҷон 24.12.2026 иҷозат дод, ки ҷойҳои безеби Instagram беҳтар карда шаванд. Ҷойи меню, саҳифаҳо ва рафтори тугмаҳо мисли Instagram мемонанд, танҳо намуд беҳтар мешавад.

- Як ранги кабуд `#4A5DF9` дар ҳама ҷо. Instagram дар вуруд, сабти ном ва дохили барнома кабудҳои гуногун дорад.
- Як шрифт дар ҳама ҷо, аз ҷумла сарлавҳаи калони саҳифаи вуруд, бо ҳарфҳои тоҷикӣ (ғ, ӣ, қ, ӯ, ҳ, ҷ).
- Profile дар телефон: шумораҳо дар боло, номҳо дар зер, калима аз миён шикаста намешавад. Матни тугма дар як сатр аст.
- Филтрҳои Notifications дар канор нарм хира мешаванд, то маълум бошад, ки боз ҳаст.
- Дар телефон ягон саҳифа ба паҳлу намелағжад.
- Гузаришҳои нарм 150–200 ms барои меню, равзана ва тугма. Агар корбар дар система ҳаракатро хомӯш карда бошад, онҳо нестанд.
- Саҳифаи вуруд тасвири худамонро дорад.
- Реклама ва пайвандҳои дигар маҳсулоти Meta нестанд.
