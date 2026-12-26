"use client";

import { Plus } from "lucide-react";
import { useState } from "react";
import { LoadError } from "@/features/profile/LoadError";
import type { ApiError } from "@/shared/api/client";
import { useT } from "@/shared/i18n/LocaleProvider";
import { Skeleton } from "@/shared/ui/skeleton";
import { useHighlights } from "./api";
import { HighlightForm } from "./HighlightDialog";
import { Scroller } from "./Scroller";
import { Cover } from "./StoryThumb";
import { openViewer } from "./viewerStore";

const item =
  "flex w-20 shrink-0 flex-col items-center gap-1.5 text-xs font-semibold md:w-24.5";
const circle =
  "flex size-16 items-center justify-center overflow-hidden rounded-full border border-line p-0.5 md:size-21.25";

// Қатори профил. Бе Highlight ба дигарон намоён нест (008-AC42).
export function Highlights({
  accountId,
  isOwner,
}: {
  accountId: string;
  isOwner: boolean;
}) {
  const t = useT();
  const words = t.stories.highlight;
  const { data, error, isFetching, refetch } = useHighlights(accountId);
  const [creating, setCreating] = useState(false);
  if (!data)
    return error ? (
      <LoadError
        error={error as ApiError}
        pending={isFetching}
        onRetry={() => refetch()}
      />
    ) : (
      <div data-skeleton className="mx-auto flex max-w-[680px] gap-3 px-4 pb-6">
        {[1, 2, 3].map((key) => (
          <div key={key} className={item}>
            <Skeleton className="size-16 rounded-full md:size-21.25" />
            <Skeleton className="h-3 w-12" />
          </div>
        ))}
      </div>
    );
  if (!data.highlights.length && !isOwner) return null;
  return (
    <section
      aria-label={words.title}
      className="mx-auto max-w-[680px] px-2 pb-6 md:px-4"
    >
      <Scroller className="scroll-px-1 p-1" previous="left-2" next="right-2">
        {data.highlights.map(({ id, name, cover }) => (
          <li key={id} className="snap-start">
            <button
              type="button"
              className={item}
              aria-label={words.open(name)}
              onClick={() => openViewer({ kind: "highlight", id })}
            >
              <span className={circle}>
                <Cover media={cover} className="rounded-full" />
              </span>
              <span className="w-full truncate text-center">{name}</span>
            </button>
          </li>
        ))}
        {isOwner && (
          <li className="snap-start">
            <button
              type="button"
              className={item}
              aria-label={words.new}
              onClick={() => setCreating(true)}
            >
              <span className={circle}>
                <Plus className="size-7" aria-hidden="true" />
              </span>
              {words.newShort}
            </button>
          </li>
        )}
      </Scroller>
      {creating && <HighlightForm onClose={() => setCreating(false)} />}
    </section>
  );
}
