import { useLayoutEffect } from "react";
import { create } from "zustand";

// Посте, ки дар экран буд, ва ҷойи он: барои бозгашт ба ҳамон ҷойи хондан. Ҳар рӯйхат ҷойи худро дорад.
type Anchor = { id: string; top: number };
// asked, explored: пахши такрории Home ва Explore, рӯйхат аз нав пурсида мешавад.
export const useFeedStore = create<{
  anchors: Record<string, Anchor>;
  asked: number;
  explored: number;
}>(() => ({ anchors: {}, asked: 0, explored: 0 }));

const cards = () => document.querySelectorAll<HTMLElement>("[data-post]");

function saveAnchor(list: string) {
  for (const card of cards()) {
    const { top, bottom } = card.getBoundingClientRect();
    if (bottom <= 80) continue;
    useFeedStore.setState(({ anchors }) => ({
      anchors: { ...anchors, [list]: { id: card.dataset.post!, top } },
    }));
    return;
  }
}

function restoreAnchor(list: string) {
  const anchor = useFeedStore.getState().anchors[list];
  const card = [...cards()].find((item) => item.dataset.post === anchor?.id);
  if (anchor && card)
    window.scrollBy({
      top: card.getBoundingClientRect().top - anchor.top,
      behavior: "instant",
    });
}

// Next.js саҳифаро ба боло мебарад: ҷой баъди он барқарор ва танҳо баъд аз нав сабт мешавад.
// Layout effect: шунаванда пеш аз ҷаҳиши саҳифаи навбатӣ бардошта мешавад.
export function useAnchor(list: string) {
  useLayoutEffect(() => {
    const save = () => saveAnchor(list);
    const frame = requestAnimationFrame(() => {
      restoreAnchor(list);
      window.addEventListener("scroll", save, { passive: true });
    });
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", save);
    };
  }, [list]);
}

export const askFeed = () =>
  useFeedStore.setState(({ asked }) => ({ asked: asked + 1 }));

// Home ё лого дар худи For You: лента аз нав ва аз аввал. Аз ду лентаи дигар пайванд ба For You мебарад.
export function onHomeClick(event: {
  ctrlKey: boolean;
  metaKey: boolean;
  shiftKey: boolean;
  preventDefault: () => void;
}) {
  if (window.location.pathname !== "/" || window.location.search) return;
  if (event.ctrlKey || event.metaKey || event.shiftKey) return;
  event.preventDefault();
  askFeed();
}
// Банди Explore дар худи Explore: рӯйхати нав. Пайванд ҳамзамон филтр ва ҷустуҷӯро пок мекунад.
export function onExploreClick() {
  if (window.location.pathname === "/explore")
    useFeedStore.setState(({ explored }) => ({ explored: explored + 1 }));
}
