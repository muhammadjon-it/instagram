"use client";

import { useMe } from "@/features/auth/session";
import { TopicPicker } from "@/features/explore/TopicPicker";
import { CaptionField } from "@/features/posts/CaptionField";
import { OptionFields } from "@/features/posts/options/OptionFields";
import { Toggle } from "@/features/profile/Toggle";
import { useT } from "@/shared/i18n/LocaleProvider";
import { Avatar } from "@/shared/ui/Avatar";
import { Captions } from "lucide-react";
import { useState } from "react";
import { Button } from "@/shared/ui/button";
import { SubtitlesDialog } from "../Subtitles";
import { change, useReelCreate } from "./reelStore";

export function DetailsStep() {
  const t = useT();
  const words = t.reels.create;
  const { username, avatarMediaId, visibility } = useMe();
  const [subtitles, setSubtitles] = useState(false);
  const extra = t.reelExtras;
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
            label={extra.template.allow}
            checked={s.allowTemplate}
            onChange={(allowTemplate) => change({ allowTemplate })}
          />
        )}
        {visibility === "PUBLIC" && (
          <>
            <Toggle
              label={extra.trial.toggle}
              checked={s.trial}
              onChange={(trial) => change({ trial })}
            />
            <p className="pb-2 text-xs text-muted">{extra.trial.hint}</p>
          </>
        )}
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
        <Button
          variant="secondary"
          className="my-2 self-start"
          aria-haspopup="dialog"
          onClick={() => setSubtitles(true)}
        >
          <Captions className="size-4" aria-hidden="true" />
          {s.subtitles.length
            ? extra.subtitles.count(s.subtitles.length)
            : extra.subtitles.title}
        </Button>
        {subtitles && (
          <SubtitlesDialog
            value={s.subtitles}
            onClose={() => setSubtitles(false)}
            onSave={(cues) => {
              change({ subtitles: cues });
              setSubtitles(false);
            }}
          />
        )}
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
