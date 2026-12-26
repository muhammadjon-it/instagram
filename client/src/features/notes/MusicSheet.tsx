"use client";

import {
  keepPreviousData,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { cn } from "cn";
import { Bookmark, Music2, Pause } from "lucide-react";
import { useEffect, useState } from "react";
import { useDebounced } from "@/features/interactions/AccountPicker";
import type { Audio } from "@/features/posts/api";
import { useSaveAudio } from "@/features/reels/api";
import {
  stopAudio,
  toggleAudio,
  useAudioPlayer,
} from "@/features/reels/audioPlayer";
import { audioTitle } from "@/features/reels/audioTitle";
import { api } from "@/shared/api/client";
import { useT } from "@/shared/i18n/LocaleProvider";
import { Avatar } from "@/shared/ui/Avatar";
import { SearchField, Sheet } from "./Sheet";

const TABS = ["foryou", "trending", "saved", "original"] as const;
type Track = Audio & { saved: boolean };

const COVERS = [
  "from-[#f59e0b] to-[#be123c]",
  "from-[#22d3ee] to-[#4338ca]",
  "from-[#a3e635] to-[#047857]",
  "from-[#f472b6] to-[#6d28d9]",
  "from-[#94a3b8] to-[#1e293b]",
];
const coverOf = (id: string) =>
  COVERS[[...id].reduce((sum, letter) => sum + letter.charCodeAt(0), 0) % 5];
const clock = (ms: number) => {
  const seconds = Math.round(ms / 1000);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
};

// Рӯйхати мусиқӣ: пахши муқова мешунавонад, пахши ном интихоб мекунад.
export function MusicSheet({
  onChoose,
  onClose,
}: {
  onChoose: (audio: Audio) => void;
  onClose: () => void;
}) {
  const t = useT();
  const client = useQueryClient();
  const [text, setText] = useState("");
  const [tab, setTab] = useState<(typeof TABS)[number]>("foryou");
  const q = useDebounced(text.trim());
  const save = useSaveAudio();
  const playing = useAudioPlayer((state) => state.id);
  const { data, error, refetch } = useQuery({
    queryKey: ["audio-browse", tab, q],
    queryFn: () =>
      api<{ items: Track[] }>(
        `/audio/browse?tab=${tab}&q=${encodeURIComponent(q)}`,
      ),
    placeholderData: keepPreviousData,
  });
  useEffect(() => stopAudio, []);
  return (
    <Sheet full title={t.notes.music} onClose={onClose}>
      <SearchField value={text} label={t.notes.search} onChange={setText} />
      <div
        role="tablist"
        aria-label={t.notes.music}
        className="flex shrink-0 gap-2 overflow-x-auto px-3.5 pt-4 pb-3 [scrollbar-width:none]"
      >
        {TABS.map((name) => (
          <button
            key={name}
            type="button"
            role="tab"
            aria-selected={tab === name}
            onClick={() => setTab(name)}
            className="h-8 shrink-0 rounded-lg bg-ink/8 px-3 text-sm font-semibold aria-selected:bg-ink aria-selected:text-bg"
          >
            {t.notes.tabs[name]}
          </button>
        ))}
      </div>
      <ul className="min-h-0 flex-1 overflow-y-auto px-3.5 pb-6">
        {data?.items.map((audio) => {
          const name = audio.title ?? t.reels.originalAudio;
          const active = playing === audio.id;
          return (
            <li key={audio.id} className="flex h-14 items-center gap-3.5">
              <button
                type="button"
                aria-label={
                  active
                    ? t.reels.audio.pauseNamed(name)
                    : t.reels.audio.playNamed(name)
                }
                onClick={() => toggleAudio(audio)}
                className="relative size-10 shrink-0 overflow-hidden rounded-lg"
              >
                {audio.owner ? (
                  <Avatar
                    name={audio.owner.username}
                    mediaId={audio.owner.avatarMediaId}
                    className="size-10 rounded-lg"
                  />
                ) : (
                  <span
                    className={cn(
                      "flex size-full items-center justify-center bg-linear-to-br text-white",
                      coverOf(audio.id),
                    )}
                  >
                    <Music2 className="size-5" aria-hidden="true" />
                  </span>
                )}
                {active && (
                  <span className="absolute inset-0 flex items-center justify-center bg-black/60 text-white">
                    <Pause className="size-5 fill-current" aria-hidden="true" />
                  </span>
                )}
              </button>
              <button
                type="button"
                aria-label={t.notes.choose(audioTitle(t, audio))}
                onClick={() => onChoose(audio)}
                className="h-full min-w-0 flex-1 text-left leading-tight"
              >
                <span className="block truncate text-sm font-semibold">
                  {name}
                </span>
                <span className="block truncate text-sm text-muted">
                  {audio.owner?.username ?? t.notes.library} •{" "}
                  {clock(audio.durationMs)}
                </span>
              </button>
              <button
                type="button"
                aria-pressed={audio.saved}
                aria-label={t.notes.save(name)}
                disabled={save.isPending}
                onClick={() =>
                  save.mutate(
                    { id: audio.id, saved: !audio.saved },
                    {
                      onSuccess: () =>
                        client.invalidateQueries({
                          queryKey: ["audio-browse"],
                        }),
                    },
                  )
                }
                className="-mr-2 flex size-10 shrink-0 items-center justify-center"
              >
                <Bookmark
                  className={cn("size-5.5", audio.saved && "fill-current")}
                  aria-hidden="true"
                />
              </button>
            </li>
          );
        })}
        {error && !data ? (
          <li role="alert" className="py-8 text-center text-sm">
            {t.errors.apiUnavailable}{" "}
            <button
              type="button"
              className="min-h-11 font-semibold underline"
              onClick={() => refetch()}
            >
              {t.common.retry}
            </button>
          </li>
        ) : (
          data?.items.length === 0 && (
            <li className="py-8 text-center text-sm text-muted">
              {t.notes.nothing}
            </li>
          )
        )}
      </ul>
    </Sheet>
  );
}
