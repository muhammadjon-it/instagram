// Номи браузер ва система аз сарлавҳаи User-Agent, барои Login Activity.
const BROWSERS = [
  [/Edg(?:e|A|iOS)?\//, "Microsoft Edge"],
  [/OPR\/|Opera/, "Opera"],
  [/YaBrowser\//, "Yandex Browser"],
  [/SamsungBrowser\//, "Samsung Internet"],
  [/Firefox\/|FxiOS\//, "Firefox"],
  [/Chrome\/|CriOS\//, "Chrome"],
  [/Safari\//, "Safari"],
];
const SYSTEMS = [
  [/iPhone|iPad|iPod/, "iOS"],
  [/Android/, "Android"],
  [/Windows/, "Windows"],
  [/Mac OS X|Macintosh/, "macOS"],
  [/CrOS/, "ChromeOS"],
  [/Linux/, "Linux"],
];
const pick = (list, text) =>
  list.find(([pattern]) => pattern.test(text))?.[1] ?? null;

export const readDevice = (userAgent) => ({
  browser: pick(BROWSERS, userAgent ?? ""),
  system: pick(SYSTEMS, userAgent ?? ""),
});
