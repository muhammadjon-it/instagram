import { toError } from "@/shared/api/client";

const WIDTH = 720;
const HEIGHT = 1280;
const FPS = 25;
const PART = 5000;
const RETRY = 2000;
const MAX_TRIES = 15;

type Cell = { x: number; y: number; w: number; h: number };

// 1: тамоми экран, 2: боло ва поён, 3–4: шабака. Ҳамон тақсим дар экран (LiveStage).
function cells(count: number): Cell[] {
  if (count <= 1) return [{ x: 0, y: 0, w: WIDTH, h: HEIGHT }];
  const h = HEIGHT / 2;
  if (count === 2)
    return [0, 1].map((row) => ({ x: 0, y: row * h, w: WIDTH, h }));
  const w = WIDTH / 2;
  if (count === 3)
    return [
      { x: 0, y: 0, w: WIDTH, h },
      { x: 0, y: h, w, h },
      { x: w, y: h, w, h },
    ];
  return Array.from({ length: count }, (_, i) => ({
    x: (i % 2) * w,
    y: Math.floor(i / 2) * h,
    w,
    h,
  }));
}

function draw(context: CanvasRenderingContext2D, videos: HTMLVideoElement[]) {
  context.fillStyle = "#000";
  context.fillRect(0, 0, WIDTH, HEIGHT);
  cells(videos.length).forEach(({ x, y, w, h }, index) => {
    const video = videos[index];
    const { videoWidth, videoHeight } = video;
    if (!videoWidth || !videoHeight) return;
    // Мисли object-cover.
    const scale = Math.max(w / videoWidth, h / videoHeight);
    const [sw, sh] = [w / scale, h / scale];
    context.save();
    context.beginPath();
    context.rect(x, y, w, h);
    context.clip();
    context.drawImage(
      video,
      (videoWidth - sw) / 2,
      (videoHeight - sh) / 2,
      sw,
      sh,
      x,
      y,
      w,
      h,
    );
    context.restore();
  });
}

// Дар таби пинҳон браузер setInterval-и саҳифаро суст мекунад, вале Worker-ро не.
function createClock(tick: () => void) {
  const url = URL.createObjectURL(
    new Blob([`setInterval(() => postMessage(0), ${1000 / FPS})`], {
      type: "text/javascript",
    }),
  );
  const worker = new Worker(url);
  URL.revokeObjectURL(url);
  worker.onmessage = tick;
  return () => worker.terminate();
}

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

// Сабти эфир дар браузери пахшкунанда (D9): экрани якҷояи ҳама ва садои ҳама.
export function createRecorder(liveId: string, firstPart: number) {
  const mimeType = [
    "video/webm;codecs=vp8,opus",
    "video/webm",
    "video/mp4",
  ].find((type) => MediaRecorder.isTypeSupported(type));
  if (!mimeType) return null;
  const canvas = document.createElement("canvas");
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const context = canvas.getContext("2d")!;
  const audio = new AudioContext();
  const mix = audio.createMediaStreamDestination();
  const sources = new Map<
    string,
    { track: MediaStreamTrack; node: MediaStreamAudioSourceNode }
  >();
  let videos: HTMLVideoElement[] = [];
  const stopClock = createClock(() => draw(context, videos));
  const stream = new MediaStream([
    ...canvas.captureStream(FPS).getVideoTracks(),
    ...mix.stream.getAudioTracks(),
  ]);
  const recorder = new MediaRecorder(stream, {
    mimeType,
    videoBitsPerSecond: 1_500_000,
    audioBitsPerSecond: 96_000,
  });

  let part = firstPart;
  let fresh = true;
  let broken = false;
  let queue = Promise.resolve();
  async function upload(blob: Blob, last: boolean) {
    if (broken) return;
    const query = new URLSearchParams({
      ...(fresh && { fresh: "1" }),
      ...(last && { last: "1" }),
    });
    for (let attempt = 0; attempt < MAX_TRIES; attempt += 1) {
      const response = await fetch(
        `/api/live/${liveId}/recording/${part}?${query}`,
        { method: "PUT", headers: { "content-type": mimeType! }, body: blob },
      ).catch(() => null);
      if (response?.ok) {
        part += 1;
        fresh = false;
        return;
      }
      if (response && response.status < 500) break;
      await wait(RETRY);
    }
    broken = true; // қисми гумшуда: боқимонда хонда намешавад, сервер он чи ҳастро нигоҳ медорад
    throw toError(0);
  }
  const push = (blob: Blob, last = false) => {
    queue = queue.then(() => upload(blob, last)).catch(() => {});
    return queue;
  };
  // Қисми охирин интизори анҷоми эфир мемонад, то сервер сабтро дарҳол тайёр кунад.
  let finished: (blob: Blob) => void;
  const lastBlob = new Promise<Blob>((resolve) => (finished = resolve));
  recorder.ondataavailable = ({ data }) => {
    if (recorder.state === "inactive") finished(data);
    else if (data.size) push(data);
  };
  recorder.start(PART);
  void audio.resume();

  return {
    show(next: HTMLVideoElement[]) {
      videos = next;
    },
    // Овозҳои ҳозира: калид → track.
    hear(tracks: Map<string, MediaStreamTrack>) {
      for (const [key, { track, node }] of sources)
        if (tracks.get(key) !== track) {
          node.disconnect();
          sources.delete(key);
        }
      for (const [key, track] of tracks) {
        if (sources.has(key)) continue;
        const node = audio.createMediaStreamSource(new MediaStream([track]));
        node.connect(mix);
        sources.set(key, { track, node });
      }
    },
    // ended: дархости анҷоми эфир.
    async stop(ended: Promise<unknown> = Promise.resolve()) {
      if (recorder.state !== "inactive") recorder.stop();
      const blob = await lastBlob;
      stopClock();
      stream.getTracks().forEach((track) => track.stop());
      void audio.close();
      await ended.catch(() => {});
      return push(blob, true);
    },
  };
}
export type Recorder = NonNullable<ReturnType<typeof createRecorder>>;
