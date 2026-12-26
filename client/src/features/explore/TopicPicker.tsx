"use client";

import { cn } from "cn";
import { useT } from "@/shared/i18n/LocaleProvider";
import { TOPICS, type Topic } from "@/shared/i18n/topics";

const MAX_TOPICS = 3;

// То 3 мавзӯъ барои пост ё Reel: Explore аз рӯйи онҳо категория месозад (R-067).
export function TopicPicker({
  title,
  topics,
  onChange,
}: {
  title: string;
  topics: Topic[];
  onChange: (topics: Topic[]) => void;
}) {
  const t = useT();
  return (
    <fieldset className="border-t border-line px-4 py-3">
      <legend className="float-left w-full pb-2 text-sm font-semibold">
        {title}
      </legend>
      <div className="clear-both flex flex-wrap gap-2">
        {TOPICS.map((topic) => {
          const on = topics.includes(topic);
          return (
            <button
              key={topic}
              type="button"
              aria-pressed={on}
              disabled={!on && topics.length >= MAX_TOPICS}
              onClick={() =>
                onChange(
                  on
                    ? topics.filter((one) => one !== topic)
                    : [...topics, topic],
                )
              }
              className={cn(
                "h-8 rounded-full px-3 text-sm font-semibold disabled:opacity-40",
                on ? "bg-ink text-bg" : "bg-secondary enabled:hover:bg-line",
              )}
            >
              {t.topics[topic]}
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}
