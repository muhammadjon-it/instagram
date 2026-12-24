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

const ago: Record<
  Locale,
  { now: string; units: [minute: string, hour: string, day: string] }
> = {
  tg: { now: "ҳозир", units: [" дақиқа", " соат", " рӯз"] },
  ru: { now: "только что", units: [" мин", " ч", " дн"] },
  en: { now: "now", units: ["m", "h", "d"] },
};

// Вақти нисбӣ то 7 рӯз, баъд санаи пурра.
export function formatAgo(date: Date, locale: Locale, now = new Date()) {
  const minutes = Math.floor((now.getTime() - date.getTime()) / 60_000);
  const { now: just, units } = ago[locale];
  if (minutes < 1) return just;
  if (minutes < 60) return `${minutes}${units[0]}`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}${units[1]}`;
  const days = Math.floor(hours / 24);
  return days < 7 ? `${days}${units[2]}` : formatDate(date, locale);
}
