import { useEffect, useState } from "react";

const HEIGHT = 96;

// Кадрҳои видео барои навори буридан ва муқова. Агар браузер видеоро накушояд, навор холӣ мемонад.
export function useFrames(
  url: string | undefined,
  durationMs: number,
  count = 8,
) {
  const [frames, setFrames] = useState<string[]>([]);
  useEffect(() => {
    if (!url || !durationMs) return;
    let stopped = false;
    const video = document.createElement("video");
    video.muted = true;
    video.preload = "auto";
    video.src = url;
    const wait = (name: string) =>
      new Promise<void>((resolve, reject) => {
        video.addEventListener(name, () => resolve(), { once: true });
        video.addEventListener("error", () => reject(video.error), {
          once: true,
        });
      });
    (async () => {
      await wait("loadeddata");
      const canvas = document.createElement("canvas");
      canvas.height = HEIGHT;
      canvas.width = Math.round(
        (HEIGHT * video.videoWidth) / video.videoHeight,
      );
      const made: string[] = [];
      for (let i = 0; i < count && !stopped; i++) {
        const seeked = wait("seeked");
        video.currentTime = ((i + 0.5) / count) * (durationMs / 1000);
        await seeked;
        canvas
          .getContext("2d")
          ?.drawImage(video, 0, 0, canvas.width, canvas.height);
        made.push(canvas.toDataURL("image/jpeg", 0.6));
        if (!stopped) setFrames([...made]);
      }
    })().catch(() => {});
    return () => {
      stopped = true;
      video.removeAttribute("src");
      video.load();
    };
  }, [url, durationMs, count]);
  return frames;
}
