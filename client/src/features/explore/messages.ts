// followedBy: rest — боз чанд обунаи ман ин ҳисобро пайгирӣ мекунанд.
export default {
  tg: {
    suggested: "Тавсияҳо барои шумо",
    all: "Ҳама",
    notInterested: "Ба ман ҷолиб нест",
    followedBy: (name: string, rest: number) =>
      `Обуначӣ: ${name}${rest ? ` ва боз ${rest}` : ""}`,
    empty: "Ҳоло тавсия нест",
  },
  ru: {
    suggested: "Рекомендации для вас",
    all: "Все",
    notInterested: "Не интересует",
    followedBy: (name: string, rest: number) =>
      `Подписаны ${name}${rest ? ` и ещё ${rest}` : ""}`,
    empty: "Рекомендаций пока нет",
  },
  en: {
    suggested: "Suggested for you",
    all: "See all",
    notInterested: "Not interested",
    followedBy: (name: string, rest: number) =>
      `Followed by ${name}${rest ? ` + ${rest} more` : ""}`,
    empty: "No suggestions yet",
  },
};
