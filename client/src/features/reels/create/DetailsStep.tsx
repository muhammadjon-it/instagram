"use client";

import { cn } from "cn";
import { useMe } from "@/features/auth/session";
import { CaptionField } from "@/features/posts/CaptionField";
import { Toggle } from "@/features/profile/Toggle";
import { useT } from "@/shared/i18n/LocaleProvider";
import { TOPICS } from "@/shared/i18n/topics";
import { Avatar } from "@/shared/ui/Avatar";
import { change, useReelCreate } from "./reelStore";

const MAX_TOPICS = 3;

export function DetailsStep() {
  const t = useT();
  const words = t.reels.create;
  const { username, avatarMediaId } = useMe();
  const s = useReelCreate();
  return (
    <div className="flex flex-col pb-4">
      <p className="flex items-center gap-3 px-4 pt-4 pb-2 text-sm font-semibold">
        <Avatar
          name={username}
          mediaId={avatarMediaId}
          className="size-7 text-xs"
        />
        <span className="truncate">{username}</span>
      </p>
      <CaptionField
        value={s.caption}
        onChange={(caption) => change({ caption })}
        plain
      />
      <fieldset className="border-t border-line px-4 py-3">
        <legend className="float-left w-full pb-2 text-sm font-semibold">
          {words.topics}
        </legend>
        <div className="clear-both flex flex-wrap gap-2">
          {TOPICS.map((topic) => {
            const on = s.topics.includes(topic);
            return (
              <button
                key={topic}
                type="button"
                aria-pressed={on}
                disabled={!on && s.topics.length >= MAX_TOPICS}
                onClick={() =>
                  change({
                    topics: on
                      ? s.topics.filter((one) => one !== topic)
                      : [...s.topics, topic],
                  })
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
      <div className="flex flex-col border-t border-line px-4 pt-2 text-sm">
        <Toggle
          label={words.feed}
          checked={s.inFeed}
          onChange={(inFeed) => change({ inFeed })}
        />
        <p className="pb-2 text-xs text-muted">{words.feedHint}</p>
        <Toggle
          label={words.comments}
          checked={s.comments}
          onChange={(comments) => change({ comments })}
        />
        <Toggle
          label={words.likes}
          checked={s.likes}
          onChange={(likes) => change({ likes })}
        />
        {!s.remixOf && (
          <Toggle
            label={words.remix}
            checked={s.allowRemix}
            onChange={(allowRemix) => change({ allowRemix })}
          />
        )}
        <Toggle
          label={words.download}
          checked={s.allowDownload}
          onChange={(allowDownload) => change({ allowDownload })}
        />
      </div>
    </div>
  );
}
