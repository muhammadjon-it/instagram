// Layout (R-161): 2–6 акс дар як акси 9:16. Танҳо дар браузер, ба сервер як файл меравад.
export const MAX_LAYOUT = 6;
const WIDTH = 1080;
const HEIGHT = 1920;
const GAP = 12;
// Шумораи аксҳо дар ҳар сатр.
const ROWS: Record<number, number[]> = {
  2: [1, 1],
  3: [1, 1, 1],
  4: [2, 2],
  5: [2, 1, 2],
  6: [2, 2, 2],
};

// null: шумора ё файл мувофиқ нест.
export async function makeLayout(files: File[]): Promise<File | null> {
  const rows = ROWS[files.length];
  if (!rows || !files.every((file) => file.type.startsWith("image/")))
    return null;
  const canvas = document.createElement("canvas");
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const context = canvas.getContext("2d");
  if (!context) return null;
  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, WIDTH, HEIGHT);
  const rest = [...files];
  const height = (HEIGHT - GAP * (rows.length - 1)) / rows.length;
  try {
    for (const [row, count] of rows.entries()) {
      const width = (WIDTH - GAP * (count - 1)) / count;
      for (let column = 0; column < count; column += 1) {
        const image = await createImageBitmap(rest.shift()!);
        // Мисли object-fit: cover, аз марказ.
        const scale = Math.max(width / image.width, height / image.height);
        const [w, h] = [width / scale, height / scale];
        context.drawImage(
          image,
          (image.width - w) / 2,
          (image.height - h) / 2,
          w,
          h,
          column * (width + GAP),
          row * (height + GAP),
          width,
          height,
        );
        image.close();
      }
    }
  } catch {
    return null;
  }
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, "image/jpeg", 0.92),
  );
  return blob && new File([blob], "layout.jpg", { type: "image/jpeg" });
}
