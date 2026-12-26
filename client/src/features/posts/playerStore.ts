import { create } from "zustand";

// Кадом видео кор мекунад. Садо ва таваққуфи дастӣ барои тамоми саҳифа ин ҷо мемонанд.
export const usePlayer = create<{
  current: string | null;
  muted: boolean;
  rate: number; // суръати тамошои Reels: 1 ё 2 (R-166)
  captions: boolean; // субтитр (R-167)
  paused: Record<string, boolean>;
}>(() => ({ current: null, muted: true, rate: 1, captions: true, paused: {} }));

const visible = new Map<string, HTMLElement>();
let frame = 0;

// Аз видеоҳои намоён наздиктарин ба маркази экран.
function choose() {
  frame = 0;
  let best: string | null = null;
  let distance = Infinity;
  if (!document.hidden)
    for (const [id, element] of visible) {
      const { top, height } = element.getBoundingClientRect();
      const away = Math.abs(top + height / 2 - window.innerHeight / 2);
      if (away < distance) [best, distance] = [id, away];
    }
  if (usePlayer.getState().current !== best)
    usePlayer.setState({ current: best });
}
const later = () => {
  frame ||= requestAnimationFrame(choose);
};

export function watchVideo(id: string, element: HTMLElement) {
  const observer = new IntersectionObserver(
    ([entry]) => {
      if (entry.intersectionRatio >= 0.5) visible.set(id, element);
      else visible.delete(id);
      choose();
    },
    { threshold: [0, 0.5] },
  );
  window.addEventListener("scroll", later, { passive: true });
  document.addEventListener("visibilitychange", choose);
  observer.observe(element);
  return () => {
    observer.disconnect();
    visible.delete(id);
    choose();
  };
}

export const setPaused = (id: string, paused: boolean) =>
  usePlayer.setState((state) => ({
    paused: { ...state.paused, [id]: paused },
    ...(paused ? {} : { current: id }),
  }));
