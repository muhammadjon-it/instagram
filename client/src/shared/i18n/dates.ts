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

// Рӯз ва соат дар минтақаи вақти ҳисоб. Бе он минтақаи браузер.
function parts(date: Date, timeZone?: string | null) {
  const list = new Intl.DateTimeFormat("en-US", {
    timeZone: timeZone ?? undefined,
    year: "numeric",
    month: "numeric",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);
  const value = (type: Intl.DateTimeFormatPartTypes) =>
    list.find((part) => part.type === type)!.value;
  return {
    day: Number(value("day")),
    month: Number(value("month")) - 1,
    year: Number(value("year")),
    time: `${value("hour")}:${value("minute")}`,
  };
}

export function formatDate(
  date: Date,
  locale: Locale,
  timeZone?: string | null,
) {
  const { day, month, year } = parts(date, timeZone);
  if (locale === "en") return `${months.en[month]} ${day}, ${year}`;
  if (locale === "ru") return `${day} ${russianInDate[month]} ${year}`;
  return `${day} ${months.tg[month].toLowerCase()}и ${year}`;
}

// Нишони рӯи расм: рӯз ва моҳи кӯтоҳ, масалан 25 ва «дек».
export function dayAndMonth(
  date: Date,
  locale: Locale,
  timeZone?: string | null,
) {
  const { day, month } = parts(date, timeZone);
  return { day, month: months[locale][month].slice(0, 3).toLowerCase() };
}

export const formatDateTime = (
  date: Date,
  locale: Locale,
  timeZone?: string | null,
) => `${formatDate(date, locale, timeZone)}, ${parts(date, timeZone).time}`;

const ago: Record<
  Locale,
  { now: string; units: [minute: string, hour: string, day: string] }
> = {
  tg: { now: "ҳозир", units: [" дақиқа", " соат", " рӯз"] },
  ru: { now: "только что", units: [" мин.", " ч.", " дн."] },
  en: { now: "now", units: ["m", "h", "d"] },
};

// Вақти нисбӣ то 7 рӯз, баъд санаи пурра.
export function formatAgo(
  date: Date,
  locale: Locale,
  now = new Date(),
  timeZone?: string | null,
) {
  const minutes = Math.floor((now.getTime() - date.getTime()) / 60_000);
  const { now: just, units } = ago[locale];
  if (minutes < 1) return just;
  if (minutes < 60) return `${minutes}${units[0]}`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}${units[1]}`;
  const days = Math.floor(hours / 24);
  return days < 7 ? `${days}${units[2]}` : formatDate(date, locale, timeZone);
}
