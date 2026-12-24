// QR-код барои пайванди профил, бе китобхона: режими байт, сатҳи L, версияҳои 1–5 (то 106 байт).
const CAPACITY = [19, 34, 55, 80, 108];
const CHECK = [7, 10, 15, 20, 26];
// Сатҳи L ва ниқоби 0 бо рамзи ислоҳи худ, тайёр аз стандарти ISO 18004.
const FORMAT = 0b111011111000100;

function multiply(a: number, b: number) {
  let result = 0;
  for (let bit = 7; bit >= 0; bit--) {
    result = (result << 1) ^ ((result >>> 7) * 0x11d);
    result ^= ((b >>> bit) & 1) * a;
  }
  return result;
}

// Байтҳои ислоҳи Рид–Соломон: агар як қисми код вайрон шавад ҳам, он хонда мешавад.
function checkBytes(data: number[], count: number) {
  const divisor = [...Array<number>(count - 1).fill(0), 1];
  let root = 1;
  for (let i = 0; i < count; i++) {
    for (let j = 0; j < count; j++)
      divisor[j] = multiply(divisor[j], root) ^ (divisor[j + 1] ?? 0);
    root = multiply(root, 2);
  }
  const rest = Array<number>(count).fill(0);
  for (const byte of data) {
    const factor = byte ^ rest.shift()!;
    rest.push(0);
    divisor.forEach((value, i) => (rest[i] ^= multiply(value, factor)));
  }
  return rest;
}

// Сатрҳои нуқтаҳо: true — сиёҳ. null: матн аз ҳад дароз аст.
export function qrMatrix(text: string): boolean[][] | null {
  const bytes = [...new TextEncoder().encode(text)];
  const index = CAPACITY.findIndex((size) => bytes.length + 2 <= size);
  if (index < 0) return null;
  const version = index + 1;
  const size = version * 4 + 17;

  // 0100, дарозӣ, байтҳо, 0000 — ҳама бо нимбайт лағжида.
  const half = [bytes.length, ...bytes];
  const data = half.map(
    (byte, i) => (((i ? half[i - 1] : 4) & 15) << 4) | (byte >> 4),
  );
  data.push((half.at(-1)! & 15) << 4);
  for (let pad = 0xec; data.length < CAPACITY[index]; pad ^= 0xec ^ 0x11)
    data.push(pad);
  data.push(...checkBytes(data, CHECK[index]));

  const rows = Array.from({ length: size }, () =>
    Array<boolean | undefined>(size).fill(undefined),
  );
  const set = (x: number, y: number, dark: boolean) => {
    if (x >= 0 && y >= 0 && x < size && y < size) rows[y][x] = dark;
  };
  for (let i = 0; i < size; i++) {
    set(6, i, i % 2 === 0);
    set(i, 6, i % 2 === 0);
  }
  for (const [cx, cy] of [
    [3, 3],
    [size - 4, 3],
    [3, size - 4],
  ])
    for (let dy = -4; dy <= 4; dy++)
      for (let dx = -4; dx <= 4; dx++) {
        const ring = Math.max(Math.abs(dx), Math.abs(dy));
        set(cx + dx, cy + dy, ring !== 2 && ring !== 4);
      }
  if (version > 1)
    for (let dy = -2; dy <= 2; dy++)
      for (let dx = -2; dx <= 2; dx++)
        set(
          size - 7 + dx,
          size - 7 + dy,
          Math.max(Math.abs(dx), Math.abs(dy)) !== 1,
        );
  for (let i = 0; i < 15; i++) {
    const dark = ((FORMAT >>> i) & 1) === 1;
    if (i < 6) set(8, i, dark);
    else if (i < 8) set(8, i + 1, dark);
    else if (i === 8) set(7, 8, dark);
    else set(14 - i, 8, dark);
    if (i < 8) set(size - 1 - i, 8, dark);
    else set(8, size - 15 + i, dark);
  }
  set(8, size - 8, true);

  // Маълумот аз кунҷи рости поён бо роҳи илонмонанд пур мешавад.
  let bit = 0;
  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    const upward = ((right + 1) & 2) === 0;
    for (let step = 0; step < size; step++)
      for (const x of [right, right - 1]) {
        const y = upward ? size - 1 - step : step;
        if (rows[y][x] !== undefined) continue;
        const dark = ((data[bit >> 3] ?? 0) >> (7 - (bit & 7))) & 1;
        bit++;
        rows[y][x] = (dark === 1) !== ((x + y) % 2 === 0);
      }
  }
  return rows as boolean[][];
}
