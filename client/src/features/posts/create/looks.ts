import type { Item } from "./createStore";

// Филтрҳо танҳо барои акс: браузер аксро пеш аз фиристодан бо ҳамин филтр аз нав месозад.
export const FILTERS = {
  Original: "",
  Clarendon: "contrast(1.2) saturate(1.35)",
  Gingham: "brightness(1.05) hue-rotate(-10deg) saturate(0.85)",
  Moon: "grayscale(1) contrast(1.1) brightness(1.1)",
  Lark: "contrast(0.9) brightness(1.12) saturate(1.1)",
  Reyes: "sepia(0.22) brightness(1.1) contrast(0.85) saturate(0.75)",
  Juno: "sepia(0.18) contrast(1.15) saturate(1.6)",
  Slumber: "saturate(0.66) brightness(1.05) sepia(0.12)",
  Crema: "sepia(0.25) contrast(0.92) saturate(0.9)",
  Ludwig: "contrast(1.05) brightness(1.05) saturate(1.25)",
  Aden: "hue-rotate(-20deg) contrast(0.9) saturate(0.85) brightness(1.2)",
  Perpetua: "contrast(1.1) brightness(1.1) hue-rotate(8deg)",
} as const;
export type FilterName = keyof typeof FILTERS;

export const TUNES = [
  "brightness",
  "contrast",
  "saturation",
  "temperature",
] as const;
export type Tune = (typeof TUNES)[number];
// Танзимот аз -100 то 100, 0 бе тағйир.
export type Look = { filter: FilterName } & Record<Tune, number>;
export const PLAIN: Look = {
  filter: "Original",
  brightness: 0,
  contrast: 0,
  saturation: 0,
  temperature: 0,
};

const isPlain = (look: Look) =>
  look.filter === "Original" && TUNES.every((name) => !look[name]);

export function cssFilter(look: Look) {
  const part = (name: string, value: number, strength: number) =>
    value ? `${name}(${1 + (value / 100) * strength})` : "";
  return [
    FILTERS[look.filter],
    part("brightness", look.brightness, 0.5),
    part("contrast", look.contrast, 0.5),
    part("saturate", look.saturation, 1),
  ]
    .filter(Boolean)
    .join(" ");
}

// Гарм ё хунук: ранги нимшаффоф бо омезиши soft-light, дар экран ва дар файл якхела.
export const tint = ({ temperature }: Look) =>
  temperature
    ? `rgba(${temperature > 0 ? "255, 140, 0" : "0, 110, 255"}, ${Math.abs(temperature) / 200})`
    : undefined;

let supported: boolean | undefined;
const canFilter = () =>
  (supported ??= "filter" in CanvasRenderingContext2D.prototype);

// Баъди оғози боркунӣ файл дигар иваз намешавад: сервер андозаи онро аллакай медонад.
export const canEdit = (item: Item) =>
  !item.isVideo && !item.uploadId && canFilter();

const MAX_SIDE = 8192;

export async function applyLook({
  file,
  url,
  mimeType,
  size,
  look,
}: Item): Promise<{ body: Blob; mimeType: string }> {
  if (!size || isPlain(look)) return { body: file, mimeType };
  const image = new Image();
  image.src = url;
  await image.decode();
  const scale = Math.min(1, MAX_SIDE / Math.max(size.width, size.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(size.width * scale);
  canvas.height = Math.round(size.height * scale);
  const context = canvas.getContext("2d")!;
  // JPEG шаффофиро намедонад.
  context.fillStyle = "#fff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.filter = cssFilter(look) || "none";
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  context.filter = "none";
  const colour = tint(look);
  if (colour) {
    context.globalCompositeOperation = "soft-light";
    context.fillStyle = colour;
    context.fillRect(0, 0, canvas.width, canvas.height);
  }
  const body = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, "image/jpeg", 0.92),
  );
  if (!body) throw new Error("canvas");
  return { body, mimeType: "image/jpeg" };
}
