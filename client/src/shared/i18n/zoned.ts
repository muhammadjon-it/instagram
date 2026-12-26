// Вақти деворӣ дар минтақаи Settings ↔ лаҳзаи UTC (013-AC9). timeZone null: минтақаи дастгоҳ.
function wall(date: Date, timeZone?: string | null) {
  const list = new Intl.DateTimeFormat("en-US", {
    timeZone: timeZone ?? undefined,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);
  const value = (type: Intl.DateTimeFormatPartTypes) =>
    list.find((part) => part.type === type)!.value;
  return `${value("year").padStart(4, "0")}-${value("month")}-${value("day")}T${value("hour")}:${value("minute")}`;
}

// Барои <input type="datetime-local">
export const toZonedInput = wall;

// null: матн сана нест.
export function fromZonedInput(text: string, timeZone?: string | null) {
  const target = Date.parse(`${text}:00Z`);
  if (Number.isNaN(target)) return null;
  let time = target;
  // Дафъаи дуюм барои рӯзе, ки соат ба тобистона ё зимистона мегузарад.
  for (let turn = 0; turn < 2; turn++)
    time -= Date.parse(`${wall(new Date(time), timeZone)}:00Z`) - target;
  return new Date(time);
}

export const zoneName = (timeZone?: string | null) =>
  timeZone ?? Intl.DateTimeFormat().resolvedOptions().timeZone;
