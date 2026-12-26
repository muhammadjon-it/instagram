export type Photo = { file: File; url: string };

const WIDTH = 1080;

async function save(canvas: HTMLCanvasElement): Promise<Photo | null> {
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, "image/jpeg", 0.9),
  );
  return (
    blob && {
      file: new File([blob], "instant.jpg", { type: "image/jpeg" }),
      url: URL.createObjectURL(blob),
    }
  );
}
function makeCanvas(width: number, height: number) {
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(width);
  canvas.height = Math.round(height);
  return { canvas, draw: canvas.getContext("2d")! };
}
// Мисли object-cover: миёнаи расм қуттиро пур мекунад.
function cover(
  draw: CanvasRenderingContext2D,
  source: CanvasImageSource,
  [width, height]: [number, number],
  [x, y, w, h]: [number, number, number, number],
) {
  const scale = Math.max(w / width, h / height);
  const [sw, sh] = [w / scale, h / scale];
  draw.drawImage(
    source,
    (width - sw) / 2,
    (height - sh) / 2,
    sw,
    sh,
    x,
    y,
    w,
    h,
  );
}

export async function toPhoto(
  source: CanvasImageSource,
  width: number,
  height: number,
  ratio: number,
) {
  const w = Math.min(width, height * ratio);
  const { canvas, draw } = makeCanvas(w, w / ratio);
  cover(draw, source, [width, height], [0, 0, canvas.width, canvas.height]);
  return save(canvas);
}

// Агар камера набошад: кадри рангин бо вақт.
export async function testShot(label: string) {
  const { canvas, draw } = makeCanvas(780, 780);
  const hue = Math.random() * 360;
  const paint = draw.createLinearGradient(0, 0, 780, 780);
  paint.addColorStop(0, `hsl(${hue} 80% 55%)`);
  paint.addColorStop(1, `hsl(${hue + 90} 80% 35%)`);
  draw.fillStyle = paint;
  draw.fillRect(0, 0, 780, 780);
  draw.fillStyle = "white";
  draw.textAlign = "center";
  draw.font = "600 56px sans-serif";
  draw.fillText(label, 390, 200, 700);
  draw.fillText(new Date().toLocaleTimeString("ru"), 390, 280);
  return save(canvas);
}

// Коллаж 3:4 дар ду сутун. Акси охирини тоқ тамоми сатрро мегирад.
export async function makeCollage(urls: string[]) {
  const images = await Promise.all(
    urls.map(async (url) => {
      const response = await fetch(url);
      if (!response.ok) throw new Error("media");
      return createImageBitmap(await response.blob());
    }),
  );
  const { canvas, draw } = makeCanvas(WIDTH, (WIDTH * 4) / 3);
  const gap = 12;
  const rows = Math.ceil(images.length / 2);
  const height = (canvas.height - gap * (rows - 1)) / rows;
  draw.fillStyle = "#0c1014";
  draw.fillRect(0, 0, canvas.width, canvas.height);
  images.forEach((image, index) => {
    const alone = index === images.length - 1 && index % 2 === 0;
    const width = alone ? WIDTH : (WIDTH - gap) / 2;
    cover(
      draw,
      image,
      [image.width, image.height],
      [
        (index % 2) * (width + gap),
        Math.floor(index / 2) * (height + gap),
        width,
        height,
      ],
    );
    image.close();
  });
  return save(canvas);
}
