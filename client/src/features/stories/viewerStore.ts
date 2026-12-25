import { create } from "zustand";
import type { Story } from "./api";

// Аз куҷо кушода шуд: тартиби Stories ва амали баъди охирин аз ҳамин вобаста аст (008-AC25).
export type Source =
  | { kind: "bar"; ids: string[]; index: number }
  | { kind: "account"; id: string }
  | { kind: "story"; id: string }
  | { kind: "highlight"; id: string }
  | { kind: "archive"; stories: Story[]; startId: string };

export const useViewer = create<{ source: Source | null; muted: boolean }>(
  () => ({ source: null, muted: false }),
);
export const openViewer = (source: Source) => useViewer.setState({ source });
export const closeViewer = () => useViewer.setState({ source: null });
export const setMuted = (muted: boolean) => useViewer.setState({ muted });
