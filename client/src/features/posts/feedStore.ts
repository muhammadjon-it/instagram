import { create } from "zustand";

// Посте, ки дар экран буд, ва ҷойи он: барои бозгашт ба ҳамон ҷойи хондан.
type Anchor = { id: string; top: number };
export const useFeedStore = create<{ anchor: Anchor | null; asked: number }>(
  () => ({ anchor: null, asked: 0 }),
);

const cards = () => document.querySelectorAll<HTMLElement>("[data-post]");

export function saveAnchor() {
  for (const card of cards()) {
    const { top, bottom } = card.getBoundingClientRect();
    if (bottom <= 80) continue;
    useFeedStore.setState({ anchor: { id: card.dataset.post!, top } });
    return;
  }
}

export function restoreAnchor() {
  const { anchor } = useFeedStore.getState();
  const card = [...cards()].find((item) => item.dataset.post === anchor?.id);
  if (anchor && card)
    window.scrollBy({
      top: card.getBoundingClientRect().top - anchor.top,
      behavior: "instant",
    });
}

// Home ё лого дар худи Home: лента аз нав ва аз аввал.
export function onHomeClick(event: {
  ctrlKey: boolean;
  metaKey: boolean;
  shiftKey: boolean;
  preventDefault: () => void;
}) {
  if (window.location.pathname !== "/") return;
  if (event.ctrlKey || event.metaKey || event.shiftKey) return;
  event.preventDefault();
  useFeedStore.setState(({ asked }) => ({ asked: asked + 1 }));
}
