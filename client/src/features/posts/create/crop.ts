export type Size = { width: number; height: number };
export type Crop = { x: number; y: number; zoom: number };
export const CENTRE: Crop = { x: 0.5, y: 0.5, zoom: 1 };

export const clampAspect = (value: number) =>
  Math.min(1.91, Math.max(0.8, value));
// «Аслӣ»: файли аввал, вале агар браузер андозаи онро надонад, аввалин файле, ки пешнамоиш дорад.
// Ҳамин таносуб дар чорчӯба намоён аст ва ба сервер меравад. undefined: танҳо сервер медонад.
export function originalAspect(sizes: (Size | null)[]) {
  const size = sizes.find((one) => one);
  return size ? clampAspect(size.width / size.height) : undefined;
}
const unit = (value: number) => Math.min(1, Math.max(0, value));

// Ҳамон формулаи server/src/media/crop.js, бе яклухткунӣ (ADR-0032).
export function cropArea({ width, height }: Size, aspect: number, crop: Crop) {
  const w = Math.min(width, height * aspect) / crop.zoom;
  const h = w / aspect;
  return {
    left: (width - w) * crop.x,
    top: (height - h) * crop.y,
    width: w,
    height: h,
  };
}

// Ҷойи файл дар чорчӯбаи пешнамоиш, бо фоиз.
export function previewStyle(size: Size, aspect: number, crop: Crop) {
  const area = cropArea(size, aspect, crop);
  return {
    width: `${(size.width / area.width) * 100}%`,
    height: `${(size.height / area.height) * 100}%`,
    left: `${(-area.left / area.width) * 100}%`,
    top: `${(-area.top / area.height) * 100}%`,
  };
}

// dx ва dy: ҳаракат ҳамчун қисми паҳно ва баландии чорчӯба.
export function moveCrop(
  size: Size,
  aspect: number,
  crop: Crop,
  dx: number,
  dy: number,
): Crop {
  const area = cropArea(size, aspect, crop);
  const freeX = size.width - area.width;
  const freeY = size.height - area.height;
  return {
    ...crop,
    x: freeX > 0.5 ? unit(crop.x - (dx * area.width) / freeX) : crop.x,
    y: freeY > 0.5 ? unit(crop.y - (dy * area.height) / freeY) : crop.y,
  };
}
