import { create } from "zustand";

// Кадом шарҳҳо ҷавобҳояшонро кушода нишон медиҳанд.
export const useOpenReplies = create<Record<string, boolean>>(() => ({}));

export const openReplies = (id: string, open = true) =>
  useOpenReplies.setState({ [id]: open });
