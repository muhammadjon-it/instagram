// Қисми буридашуда бо пикселҳо. Client дар create/crop.ts ҳамин формуларо дорад (ADR-0032).
// zoom 1: калонтарин чорчӯбаи таносуби aspect. x ва y: ҷойи он дар ҷойи озод (0–1).
export function cropBox({ width, height }, { aspect, x, y, zoom }) {
  const fit = Math.min(width, height * aspect) / zoom;
  const w = Math.min(width, Math.max(2, Math.round(fit)));
  const h = Math.min(height, Math.max(2, Math.round(fit / aspect)));
  return {
    left: Math.round((width - w) * x),
    top: Math.round((height - h) * y),
    width: w,
    height: h,
  };
}

// Филтри FFmpeg, ё null, агар ҳеҷ чиз бурида нашавад.
export function cropFilter(size, crop) {
  if (!crop) return null;
  const { left, top, width, height } = cropBox(size, crop);
  // Як пиксели фарқ аз яклухткунӣ буридан нест.
  if (size.width - width <= 1 && size.height - height <= 1) return null;
  return `crop=${width}:${height}:${left}:${top}`;
}
