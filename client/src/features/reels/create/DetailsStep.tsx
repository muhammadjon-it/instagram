"use client";

import { useMe } from "@/features/auth/session";
import { TopicPicker } from "@/features/explore/TopicPicker";
import { CaptionField } from "@/features/posts/CaptionField";
import { OptionFields } from "@/features/posts/options/OptionFields";
import { Toggle } from "@/features/profile/Toggle";
import { useT } from "@/shared/i18n/LocaleProvider";
import { Avatar } from "@/shared/ui/Avatar";
import { change, useReelCreate } from "./reelStore";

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
      <TopicPicker
        title={words.topics}
        topics={s.topics}
        onChange={(topics) => change({ topics })}
      />
      <div className="flex flex-col border-t border-line px-4 pt-2 text-sm">
        <Toggle
          label={words.feed}
          checked={s.inFeed}
          onChange={(inFeed) => change({ inFeed })}
        />
        <p className="pb-2 text-xs text-muted">{words.feedHint}</p>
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
        <OptionFields
          value={s.options}
          onChange={(options) =>
            change({ options: { ...s.options, ...options } })
          }
        />
      </div>
    </div>
  );
}
