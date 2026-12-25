"use client";

import { cn } from "cn";
import { useT } from "@/shared/i18n/LocaleProvider";
import { Avatar } from "@/shared/ui/Avatar";
import type { Ring } from "./api";

const colors = {
  NEW: "bg-[linear-gradient(45deg,#f9ce34,#ee2a7b,#6228d7)]",
  CLOSE: "bg-[#1cd14f]",
  SEEN: "bg-line",
  SEEN_CLOSE: "bg-line",
};

// Аватар бо ҳалқа. Ҳолатро экранхон аз ringLabel мегирад, ранг танҳо барои чашм аст.
export function RingAvatar({
  name,
  mediaId,
  ring,
  className,
  width = "p-0.5",
}: {
  name: string;
  mediaId?: string | null;
  ring: Ring;
  className?: string;
  width?: string;
}) {
  if (!ring)
    return <Avatar name={name} mediaId={mediaId} className={className} />;
  return (
    <span
      data-ring={ring}
      className={cn(
        "relative inline-flex shrink-0 rounded-full align-top",
        width,
        colors[ring],
      )}
    >
      <span className={cn("inline-flex rounded-full bg-bg", width)}>
        <Avatar name={name} mediaId={mediaId} className={className} />
      </span>
      {ring === "SEEN_CLOSE" && (
        <span
          aria-hidden="true"
          className="absolute right-0 bottom-0 size-3 rounded-full border-2 border-bg bg-[#1cd14f]"
        />
      )}
    </span>
  );
}

export function useRingLabel() {
  const t = useT();
  return (name: string, ring: NonNullable<Ring>, isOwn = false) =>
    isOwn
      ? `${t.stories.yours}: ${t.stories.ownRing[ring === "CLOSE" ? "CLOSE" : "NEW"]}`
      : `${t.stories.open(name)}: ${t.stories.ring[ring]}`;
}
