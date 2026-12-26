// Матни кӯтоҳи About, Help, Privacy ва Terms (012-AC17).
type Info = Record<
  "about" | "help" | "privacy" | "terms",
  { title: string; text: string[] }
>;
const names = (list: string[]) => list.map((name) => `@${name}`).join(", ");

const tg = {
  feeds: "Лентаҳо",
  variants: {
    "for-you": "Барои шумо",
    following: "Обунаҳо",
    favorites: "Баргузида",
  },
  repostedBy: (name: string, more: number) =>
    more
      ? `@${name} ва боз ${more} нафар бознашр карданд`
      : `@${name} бознашр кард`,
  welcome: "Хуш омадед! Одамонро ёбед ё пости аввали худро созед.",
  findPeople: "Ҷустуҷӯи одамон",
  suggested: "Барои шумо тавсия мешавад",
  seeAll: "Дидани ҳама",
  switch: "Иваз кардан",
  noSuggest: (name: string) => `@${name}-ро дигар тавсия накардан`,
  refused: (name: string) => `@${name} дигар тавсия намешавад`,
  noPeople: "Ҳоло тавсия нест",
  reason: {
    MUTUAL: (list: string[], more: number) =>
      `Обуначиён: ${names(list)}${more ? ` ва боз ${more}` : ""}`,
    FOLLOWS_YOU: "Ба шумо обуна аст",
    FOR_YOU: "Барои шумо тавсия мешавад",
  },
  noted: {
    interested: "Чунин нашрҳо бештар мебароянд",
    notInterested: "Чунин нашрҳо камтар мебароянд",
    noSuggest: "Нашрҳои ин ҳисоб дигар тавсия намешаванд",
  },
  filters: {
    title: "Филтрҳо",
    "for-you": "Барои шумо",
    trending: "Маъмул",
    reels: "Reels",
  },
  grid: "Нашрҳои тавсияшуда",
  empty: "Дар ин ҷо ҳоло нашр нест",
  search: "Ҷустуҷӯ",
  topics: "Мавзӯъ (то 3, ихтиёрӣ)",
  favorites: {
    hint: "Танҳо шумо медонед, ки кӣ дар рӯйхат аст. Нашрҳояшон дар лентаи «Баргузида» меоянд.",
    search: "Ҷустуҷӯ дар обунаҳо",
    members: "Дар рӯйхат",
    suggested: "Обунаҳо",
    empty: "Рӯйхат холӣ аст",
    nobody: "Обунаи дигар барои илова нест",
    notFound: "Касе ёфт нашуд",
    add: (name: string) => `Илова кардани ${name}`,
    remove: (name: string) => `Хориҷ кардани ${name}`,
    addShort: "Илова",
    removeShort: "Хориҷ",
    manage: "Танзими рӯйхат",
    feedEmpty:
      "Ҳисобҳои дӯстдоштаро интихоб кунед, то нашрҳояшон ин ҷо биёянд.",
    choose: "Интихоби ҳисобҳо",
    menuAdd: "Ба «Баргузида» илова кардан",
    menuRemove: "Аз «Баргузида» хориҷ кардан",
    added: "Ба «Баргузида» илова шуд",
    removed: "Аз «Баргузида» хориҷ шуд",
  },
  content: {
    lists: {
      favorites: "Баргузида",
      interested: "Ҷолиб аст",
      "not-interested": "Ҷолиб нест",
      hidden: "Нашрҳои пинҳонкарда",
      accounts: "Ҳисобҳои тавсиянашаванда",
      words: "Калимаҳои пинҳон",
      reset: "Аз нав сар кардани тавсияҳо",
    },
    empty: "Рӯйхат холӣ аст",
    lost: "Ин нашр дигар дастрас нест",
    undo: "Бекор кардан",
    undoPost: (name: string) => `Бекор кардан: нашри @${name}`,
    undoAccount: (name: string) => `Боз тавсия кардани @${name}`,
    words: {
      hint: "Шарҳҳои зери нашрҳои шумо ва дархостҳои паём бо ин калимаҳо пинҳон мешаванд. Нависанда инро намедонад. Якчанд калимаро бо вергул ҷудо кунед.",
      label: "Калима ё ибора",
      add: "Илова",
      remove: (word: string) => `Хориҷ кардани «${word}»`,
      empty: "Ҳанӯз калима нест",
      REQUIRED: "Калимаро нависед",
      TOO_LONG: "Ҳар калима то 50 аломат буда метавонад",
      MAX: "То 100 калима илова кардан мумкин аст",
    },
    resetHint:
      "Тавсияҳо мисли корбари нав сар мешаванд. Лайк, захира, обуна ва маҳдудиятҳо мемонанд.",
    resetTitle: "Тавсияҳоро аз нав сар мекунед?",
    resetAction: "Аз нав сар кардан",
    resetDone: "Тавсияҳо аз нав сар шуданд",
  },
  infoBack: "Ба саҳифаи асосӣ",
  info: {
    about: {
      title: "Дар бораи лоиҳа",
      text: [
        "Ин лоиҳаи таълимии ду донишҷӯ аст, ки имконоти Instagram-ро меомӯзад.",
        "Лоиҳа бо ширкати Meta ва Instagram-и расмӣ алоқа надорад.",
      ],
    },
    help: {
      title: "Кӯмак",
      text: [
        "Парол фаромӯш шуд: дар саҳифаи вуруд «Паролро фаромӯш кардед?»-ро пахш кунед.",
        "Одам ё нашрро ёфтан: «Ҷустуҷӯ»-ро кушоед ва ном ё ҳештегро нависед.",
        "Тавсияҳо мувофиқ нестанд: Танзимот → «Танзими мундариҷа».",
        "Хато ёфтед: «Бештар» → «Хабар аз мушкилӣ».",
      ],
    },
    privacy: {
      title: "Махфият",
      text: [
        "Нашрҳои ҳисоби пӯшидаро танҳо обуначиёни қабулшуда мебинанд. Онҳо ба тавсияҳо намераванд.",
        "Тавсияҳо аз рӯйи амалҳои худи шумо дар ин сайт сохта мешаванд: лайк, захира, шарҳ, обуна ва тамошо. Онҳоро дар Танзимот аз нав сар кардан мумкин аст.",
        "Нусхаи маълумоти худро дар Танзимот гирифтан мумкин аст. Ҳисоби ҳазфшуда баъди 30 рӯз пурра нест мешавад.",
      ],
    },
    terms: {
      title: "Шартҳои истифода",
      text: [
        "Танҳо чизеро нашр кунед, ки ҳаққи нашрашро доред.",
        "Таҳқир, таҳдид, фиреб ва спам манъ аст. Барои ин «Шикоят» ҳаст.",
        "Сайт барои омӯзиш аст, пас маълумоти муҳимро танҳо дар ин ҷо нигоҳ надоред.",
      ],
    },
  } as Info,
};

const ru: typeof tg = {
  feeds: "Ленты",
  variants: {
    "for-you": "Для вас",
    following: "Подписки",
    favorites: "Избранное",
  },
  repostedBy: (name, more) =>
    more ? `Репост от @${name} и ещё ${more}` : `Репост от @${name}`,
  welcome: "Добро пожаловать! Найдите людей или создайте первую публикацию.",
  findPeople: "Найти людей",
  suggested: "Рекомендации для вас",
  seeAll: "Все",
  switch: "Переключиться",
  noSuggest: (name) => `Не рекомендовать @${name}`,
  refused: (name) => `@${name} больше не рекомендуется`,
  noPeople: "Рекомендаций пока нет",
  reason: {
    MUTUAL: (list, more) =>
      `Подписаны: ${names(list)}${more ? ` и ещё ${more}` : ""}`,
    FOLLOWS_YOU: "Подписан(а) на вас",
    FOR_YOU: "Рекомендации для вас",
  },
  noted: {
    interested: "Похожих публикаций станет больше",
    notInterested: "Похожих публикаций станет меньше",
    noSuggest: "Публикации этого аккаунта больше не рекомендуются",
  },
  filters: {
    title: "Фильтры",
    "for-you": "Для вас",
    trending: "Популярное",
    reels: "Reels",
  },
  grid: "Рекомендованные публикации",
  empty: "Здесь пока нет публикаций",
  search: "Поиск",
  topics: "Темы (до 3, необязательно)",
  favorites: {
    hint: "Только вы знаете, кто в списке. Их публикации собраны в ленте «Избранное».",
    search: "Поиск в подписках",
    members: "В списке",
    suggested: "Подписки",
    empty: "Список пуст",
    nobody: "Больше некого добавить",
    notFound: "Никого не найдено",
    add: (name) => `Добавить ${name}`,
    remove: (name) => `Убрать ${name}`,
    addShort: "Добавить",
    removeShort: "Убрать",
    manage: "Изменить список",
    feedEmpty: "Выберите любимые аккаунты, и их публикации появятся здесь.",
    choose: "Выбрать аккаунты",
    menuAdd: "Добавить в избранное",
    menuRemove: "Убрать из избранного",
    added: "Добавлено в избранное",
    removed: "Убрано из избранного",
  },
  content: {
    lists: {
      favorites: "Избранное",
      interested: "Интересно",
      "not-interested": "Не интересно",
      hidden: "Скрытые публикации",
      accounts: "Аккаунты без рекомендаций",
      words: "Скрытые слова",
      reset: "Сброс рекомендаций",
    },
    empty: "Список пуст",
    lost: "Эта публикация больше недоступна",
    undo: "Отменить",
    undoPost: (name) => `Отменить: публикация @${name}`,
    undoAccount: (name) => `Снова рекомендовать @${name}`,
    words: {
      hint: "Комментарии под вашими публикациями и запросы на переписку с этими словами скрываются. Автор об этом не узнает. Несколько слов разделяйте запятой.",
      label: "Слово или фраза",
      add: "Добавить",
      remove: (word) => `Убрать «${word}»`,
      empty: "Слов пока нет",
      REQUIRED: "Введите слово",
      TOO_LONG: "Одно слово может быть до 50 символов",
      MAX: "Можно добавить до 100 слов",
    },
    resetHint:
      "Рекомендации начнутся как у нового пользователя. Лайки, сохранения, подписки и ограничения останутся.",
    resetTitle: "Сбросить рекомендации?",
    resetAction: "Сбросить",
    resetDone: "Рекомендации сброшены",
  },
  infoBack: "На главную",
  info: {
    about: {
      title: "О проекте",
      text: [
        "Это учебный проект двух студентов, которые изучают возможности Instagram.",
        "Проект не связан с компанией Meta и официальным Instagram.",
      ],
    },
    help: {
      title: "Помощь",
      text: [
        "Забыли пароль: на странице входа нажмите «Забыли пароль?».",
        "Найти человека или публикацию: откройте «Поиск» и введите имя или хештег.",
        "Рекомендации не подходят: Настройки → «Настройки контента».",
        "Нашли ошибку: «Ещё» → «Сообщить о проблеме».",
      ],
    },
    privacy: {
      title: "Конфиденциальность",
      text: [
        "Публикации закрытого аккаунта видят только принятые подписчики. В рекомендации они не попадают.",
        "Рекомендации строятся по вашим действиям на этом сайте: лайкам, сохранениям, комментариям, подпискам и просмотрам. Их можно сбросить в настройках.",
        "Копию своих данных можно скачать в настройках. Удалённый аккаунт полностью исчезает через 30 дней.",
      ],
    },
    terms: {
      title: "Условия использования",
      text: [
        "Публикуйте только то, на что у вас есть права.",
        "Оскорбления, угрозы, обман и спам запрещены. Для этого есть «Пожаловаться».",
        "Сайт создан для учёбы, поэтому не храните важные данные только здесь.",
      ],
    },
  },
};

const en: typeof tg = {
  feeds: "Feeds",
  variants: {
    "for-you": "For you",
    following: "Following",
    favorites: "Favorites",
  },
  repostedBy: (name, more) =>
    more ? `@${name} and ${more} more reposted` : `@${name} reposted`,
  welcome: "Welcome! Find people or create your first post.",
  findPeople: "Find people",
  suggested: "Suggested for you",
  seeAll: "See all",
  switch: "Switch",
  noSuggest: (name) => `Don't suggest @${name}`,
  refused: (name) => `@${name} will not be suggested`,
  noPeople: "No suggestions yet",
  reason: {
    MUTUAL: (list, more) =>
      `Followed by ${names(list)}${more ? ` + ${more} more` : ""}`,
    FOLLOWS_YOU: "Follows you",
    FOR_YOU: "Suggested for you",
  },
  noted: {
    interested: "You will see more posts like this",
    notInterested: "You will see fewer posts like this",
    noSuggest: "Posts from this account will not be suggested",
  },
  filters: {
    title: "Filters",
    "for-you": "For you",
    trending: "Trending",
    reels: "Reels",
  },
  grid: "Suggested posts",
  empty: "There are no posts here yet",
  search: "Search",
  topics: "Topics (up to 3, optional)",
  favorites: {
    hint: "Only you know who is on the list. Their posts are in the Favorites feed.",
    search: "Search the people you follow",
    members: "On the list",
    suggested: "Following",
    empty: "The list is empty",
    nobody: "There is nobody else to add",
    notFound: "Nobody was found",
    add: (name) => `Add ${name}`,
    remove: (name) => `Remove ${name}`,
    addShort: "Add",
    removeShort: "Remove",
    manage: "Edit the list",
    feedEmpty: "Choose your favorite accounts to see their posts here.",
    choose: "Choose accounts",
    menuAdd: "Add to favorites",
    menuRemove: "Remove from favorites",
    added: "Added to favorites",
    removed: "Removed from favorites",
  },
  content: {
    lists: {
      favorites: "Favorites",
      interested: "Interested",
      "not-interested": "Not interested",
      hidden: "Hidden posts",
      accounts: "Accounts not suggested",
      words: "Hidden words",
      reset: "Reset recommendations",
    },
    empty: "The list is empty",
    lost: "This post is no longer available",
    undo: "Undo",
    undoPost: (name) => `Undo: the post of @${name}`,
    undoAccount: (name) => `Suggest @${name} again`,
    words: {
      hint: "Comments under your posts and message requests with these words are hidden. The writer is not told. Separate several words with commas.",
      label: "Word or phrase",
      add: "Add",
      remove: (word) => `Remove “${word}”`,
      empty: "No words yet",
      REQUIRED: "Enter a word",
      TOO_LONG: "A word can have up to 50 characters",
      MAX: "You can add up to 100 words",
    },
    resetHint:
      "Recommendations start as for a new account. Your likes, saves, follows and restrictions stay.",
    resetTitle: "Reset recommendations?",
    resetAction: "Reset",
    resetDone: "Recommendations were reset",
  },
  infoBack: "Go to Home",
  info: {
    about: {
      title: "About",
      text: [
        "This is a study project by two students who are learning how Instagram works.",
        "It is not connected with Meta or the official Instagram.",
      ],
    },
    help: {
      title: "Help",
      text: [
        "Forgot your password: press “Forgot password?” on the login page.",
        "Find a person or a post: open Search and type a name or a hashtag.",
        "The suggestions do not fit: Settings → Content preferences.",
        "Found a problem: More → Report a problem.",
      ],
    },
    privacy: {
      title: "Privacy",
      text: [
        "Only accepted followers see the posts of a private account. They are never recommended.",
        "Recommendations come from your own actions on this site: likes, saves, comments, follows and views. You can reset them in Settings.",
        "You can download a copy of your data in Settings. A deleted account disappears completely after 30 days.",
      ],
    },
    terms: {
      title: "Terms",
      text: [
        "Publish only what you have the right to publish.",
        "Insults, threats, fraud and spam are not allowed. Use Report for them.",
        "The site is made for learning, so do not keep important data only here.",
      ],
    },
  },
};

export default { tg, ru, en };
