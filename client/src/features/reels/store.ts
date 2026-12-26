import { create } from "zustand";
import type { Tab } from "./api";

export type Note = "interested" | "notInterested" | "noSuggest";

// tab: бахши кушода, то «Бозгашт» аз профил ба ҳамон рӯйхат баргардад.
// notes: ҷавоб ба амали тавсия дар болои Reel, бо «Баргардонидан» (010-AC15).
// gone: Reel-ҳои худам, ки ҳозир ҳазф шуданд.
export const useReels = create<{
  tab: Tab;
  notes: Record<string, Note | undefined>;
  gone: Record<string, true>;
}>(() => ({ tab: "for-you", notes: {}, gone: {} }));

export const setNote = (id: string, note?: Note) =>
  useReels.setState(({ notes }) => ({ notes: { ...notes, [id]: note } }));
export const markGone = (id: string) =>
  useReels.setState(({ gone }) => ({ gone: { ...gone, [id]: true } }));
