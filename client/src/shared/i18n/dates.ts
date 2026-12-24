import type { Locale } from "./locale";

// Рӯйхати худамон: на ҳар браузер номи моҳҳоро ба тоҷикӣ медонад.
export const months: Record<Locale, string[]> = {
  tg: "Январ Феврал Март Апрел Май Июн Июл Август Сентябр Октябр Ноябр Декабр".split(
    " ",
  ),
  ru: "Январь Февраль Март Апрель Май Июнь Июль Август Сентябрь Октябрь Ноябрь Декабрь".split(
    " ",
  ),
  en: "January February March April May June July August September October November December".split(
    " ",
  ),
};

const russianInDate =
  "января февраля марта апреля мая июня июля августа сентября октября ноября декабря".split(
    " ",
  );

export function formatDate(date: Date, locale: Locale) {
  const day = date.getDate();
  const month = date.getMonth();
  const year = date.getFullYear();
  if (locale === "en") return `${months.en[month]} ${day}, ${year}`;
  if (locale === "ru") return `${day} ${russianInDate[month]} ${year}`;
  return `${day} ${months.tg[month].toLowerCase()}и ${year}`;
}
