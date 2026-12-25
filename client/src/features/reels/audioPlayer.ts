import { create } from "zustand";
import type { Audio as ReelAudio } from "@/features/posts/api";

// Як садо дар як вақт: саҳифаи аудио, Saved ва интихоби садо ҳаминро истифода мебаранд.
export const useAudioPlayer = create<{ id: string | null; failed: boolean }>(
  () => ({ id: null, failed: false }),
);
let element: HTMLAudioElement | null = null;

export function stopAudio() {
  element?.pause();
  element = null;
  useAudioPlayer.setState({ id: null });
}
export function toggleAudio({ id, url }: ReelAudio) {
  const same = useAudioPlayer.getState().id === id;
  stopAudio();
  if (same) return;
  const audio = new Audio(url);
  element = audio;
  useAudioPlayer.setState({ id, failed: false });
  audio.onended = () => element === audio && stopAudio();
  audio.play().catch(() => {
    if (element !== audio) return;
    stopAudio();
    useAudioPlayer.setState({ failed: true });
  });
}
