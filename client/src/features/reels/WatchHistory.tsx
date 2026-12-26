"use client";

import { X } from "lucide-react";
import { useState } from "react";
import { ConfirmDialog } from "@/features/profile/ConfirmDialog";
import { LoadError } from "@/features/profile/LoadError";
import { LoadMore } from "@/features/profile/LoadMore";
import { useT } from "@/shared/i18n/LocaleProvider";
import { Button } from "@/shared/ui/button";
import { Input } from "@/shared/ui/input";
import { showToast } from "@/shared/ui/toast";
import { useDebounced } from "@/features/direct/NewMessage";
import { useClearHistory, useWatchHistory } from "./api";
import { REEL_GRID, ReelGridSkeleton, ReelTile } from "./ReelGrid";

const DAY = 24 * 60 * 60_000;
// Рӯз бо вақти дастгоҳ. «То сана» худи ҳамон рӯзро дар бар мегирад.
const from = (day: string) => day && new Date(`${day}T00:00`).toISOString();
const until = (day: string) =>
  day && new Date(new Date(`${day}T00:00`).getTime() + DAY).toISOString();

// Settings → Watch History (010-AC34, AC35).
export function WatchHistory() {
  const t = useT();
  const words = t.reels.history;
  const [first, setFirst] = useState("");
  const [last, setLast] = useState("");
  const [author, setAuthor] = useState("");
  const [asking, setAsking] = useState(false);
  const query = useWatchHistory({
    from: from(first),
    to: until(last),
    author: useDebounced(author),
  });
  const clear = useClearHistory();
  const items = query.data?.pages.flatMap((page) => page.items);
  const filtered = Boolean(first || last || author);
  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-muted">{words.hint}</p>
      <div className="grid grid-cols-2 gap-3">
        <label className="text-sm">
          {words.from}
          <Input
            type="date"
            className="mt-1"
            value={first}
            max={last || undefined}
            onChange={(event) => setFirst(event.target.value)}
          />
        </label>
        <label className="text-sm">
          {words.to}
          <Input
            type="date"
            className="mt-1"
            value={last}
            min={first || undefined}
            onChange={(event) => setLast(event.target.value)}
          />
        </label>
        <label className="col-span-2 text-sm">
          {words.author}
          <Input
            type="search"
            className="mt-1"
            placeholder={words.authorHint}
            maxLength={100}
            value={author}
            onChange={(event) => setAuthor(event.target.value)}
          />
        </label>
      </div>
      <div className="flex gap-2">
        {filtered && (
          <Button
            variant="secondary"
            onClick={() => {
              setFirst("");
              setLast("");
              setAuthor("");
            }}
          >
            {words.reset}
          </Button>
        )}
        {(filtered || Boolean(items?.length)) && (
          <Button variant="secondary" onClick={() => setAsking(true)}>
            {words.clear}
          </Button>
        )}
      </div>
      {!items ? (
        query.error ? (
          <LoadError
            error={query.error}
            pending={query.isFetching}
            onRetry={() => query.refetch()}
          />
        ) : (
          <ReelGridSkeleton />
        )
      ) : items.length ? (
        <ul
          className={REEL_GRID}
          aria-label={t.settings.sections.history.title}
        >
          {items.map(({ reel }) => (
            <li key={reel.id}>
              <ReelTile
                id={reel.id}
                username={reel.author.username}
                media={reel.media[0]}
              >
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 bottom-0 truncate bg-black/60 px-2 py-1 text-xs text-white"
                >
                  @{reel.author.username}
                </span>
                <button
                  type="button"
                  aria-label={words.remove(reel.author.username)}
                  disabled={clear.isPending}
                  onClick={() => clear.mutate(reel.id)}
                  className="absolute top-1 right-1 flex size-8 items-center justify-center rounded-full bg-black/60 text-white hover:bg-black/80"
                >
                  <X className="size-4" aria-hidden="true" />
                </button>
              </ReelTile>
            </li>
          ))}
        </ul>
      ) : (
        <p role="status" className="py-16 text-center text-muted">
          {filtered ? words.nothing : words.empty}
        </p>
      )}
      <LoadMore query={query} />
      {asking && (
        <ConfirmDialog
          title={words.clearTitle}
          text={words.clearHint}
          action={words.clear}
          danger
          pending={clear.isPending}
          onClose={() => setAsking(false)}
          onConfirm={() =>
            clear.mutate(undefined, {
              onSuccess() {
                setAsking(false);
                showToast(words.cleared);
              },
            })
          }
        />
      )}
    </div>
  );
}
