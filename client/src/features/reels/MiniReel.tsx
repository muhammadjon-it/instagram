"use client";

import { create } from "zustand";
import { setPaused, usePlayer } from "@/features/posts/playerStore";
import type { Reel } from "./api";

// Picture-in-Picture (R-169): видео дар AppShell меистад, пас гузариш ба саҳифаи дигар онро намебандад.
const box: { element: HTMLVideoElement | null } = { element: null };
export const useMini = create<{ id: string | null }>(() => ({ id: null }));

export const canMini = () =>
  document.pictureInPictureEnabled &&
  "requestPictureInPicture" in HTMLVideoElement.prototype;

export async function openMini(reel: Reel, time: number) {
  const { element } = box;
  if (!element) return;
  const { muted, rate } = usePlayer.getState();
  element.src = reel.media[0].url;
  await new Promise((resolve, reject) => {
    element.onloadedmetadata = resolve;
    element.onerror = reject;
  });
  element.currentTime = time;
  element.muted = muted;
  element.playbackRate = rate;
  setPaused(reel.id, true);
  await element.requestPictureInPicture();
  element.addEventListener("leavepictureinpicture", closeMini, { once: true });
  useMini.setState({ id: reel.id });
  await element.play();
}

export function closeMini() {
  if (!useMini.getState().id) return;
  useMini.setState({ id: null });
  if (document.pictureInPictureElement === box.element)
    document.exitPictureInPicture().catch(() => {});
  box.element?.pause();
}

export const MiniReel = () => (
  <video
    ref={(element) => {
      box.element = element;
    }}
    data-mini
    loop
    playsInline
    aria-hidden="true"
    tabIndex={-1}
    className="pointer-events-none fixed bottom-0 left-0 size-px opacity-0"
  />
);
