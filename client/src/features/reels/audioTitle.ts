import type { Audio } from "@/features/posts/api";
import type { Messages } from "@/shared/i18n/messages";

// Садои аслии Reel ном надорад: «ali · Садои аслӣ».
export const audioTitle = (t: Messages, { title, owner }: Audio) =>
  [owner?.username, title ?? t.reels.originalAudio].filter(Boolean).join(" · ");
