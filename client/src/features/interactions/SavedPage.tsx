"use client";

import { Bookmark, Music2, NotebookPen } from "lucide-react";
import { useState } from "react";
import { useMe } from "@/features/auth/session";
import { LoadError } from "@/features/profile/LoadError";
import { LoadMore } from "@/features/profile/LoadMore";
import { Empty, GridSkeleton } from "@/features/profile/ProfileTabs";
import { useLocale, useT } from "@/shared/i18n/LocaleProvider";
import { SafeLink } from "@/shared/ui/SafeLink";
import { formatDateTime } from "@/shared/i18n/dates";
import { Input } from "@/shared/ui/input";
import { useDebounced } from "./AccountPicker";
import { useRemoveSaved, useSaves, type SavedItem } from "./api";
import { SaveNote } from "./SaveNote";
import { PostTile, TILES } from "./PostTile";

export function SavedPage() {
  const t = useT();
  return (
    <div className="mx-auto w-full max-w-[935px] px-0 py-6 md:px-5">
      <h1 className="px-4 text-xl font-bold md:px-0">
        {t.interactions.savedTitle}
      </h1>
      <SafeLink
        href="/saved/audio"
        className="mx-4 my-5 flex min-h-13 items-center gap-3 rounded-xl border border-line p-3 text-sm font-semibold hover:bg-surface md:mx-0"
      >
        <Music2 aria-hidden="true" className="size-6 shrink-0" />
        {t.reels.audio.savedTitle}
      </SafeLink>
      <SavedGrid />
    </div>
  );
}

// Дар профил (бахши Saved) низ истифода мешавад.
export function SavedGrid() {
  const words = useT().profileExtras;
  const [text, setText] = useState("");
  const q = useDebounced(text.trim());
  return (
    <>
      <div className="px-4 pb-3 md:px-0">
        <Input
          type="search"
          value={text}
          maxLength={100}
          aria-label={words.search}
          placeholder={words.search}
          onChange={(event) => setText(event.target.value)}
        />
      </div>
      <Items key={q} q={q} />
    </>
  );
}

function Items({ q }: { q: string }) {
  const t = useT();
  const { locale } = useLocale();
  const { timeZone } = useMe();
  const [noting, setNoting] = useState<SavedItem | null>(null);
  const query = useSaves(q);
  const remove = useRemoveSaved();
  if (!query.data)
    return query.error ? (
      <LoadError
        error={query.error}
        pending={query.isFetching}
        onRetry={() => query.refetch()}
      />
    ) : (
      <GridSkeleton />
    );
  const items = query.data.pages.flatMap((page) => page.items);
  if (!items.length && q)
    return (
      <p role="status" className="py-16 text-center text-muted">
        {t.profileExtras.notFound}
      </p>
    );
  if (!items.length)
    return (
      <Empty icon={Bookmark} title={t.interactions.savedEmpty}>
        {t.interactions.savedHint}
      </Empty>
    );
  return (
    <>
      <ul className={TILES} aria-label={t.interactions.savedTitle}>
        {items.map((item) => {
          const { postId, post, canRemove, note, remindAt } = item;
          return (
            <li key={postId} className="relative">
              {post && (
                <>
                  {(note || remindAt) && (
                    <p className="pointer-events-none absolute inset-x-0 bottom-0 z-10 bg-black/65 p-2 text-xs text-white">
                      {note && (
                        <span className="line-clamp-2 break-words">{note}</span>
                      )}
                      {remindAt && (
                        <span className="block truncate">
                          {t.profileExtras.remindOn(
                            formatDateTime(
                              new Date(remindAt),
                              locale,
                              timeZone,
                            ),
                          )}
                        </span>
                      )}
                    </p>
                  )}
                  {item.saved && (
                    <button
                      type="button"
                      aria-label={t.profileExtras.note}
                      className="absolute top-1 right-1 z-10 flex size-9 items-center justify-center rounded-full bg-black/60 text-white hover:bg-black/80"
                      onClick={() => setNoting(item)}
                    >
                      <NotebookPen className="size-4" aria-hidden="true" />
                    </button>
                  )}
                </>
              )}
              {post ? (
                <PostTile post={post} />
              ) : (
                <div className="flex aspect-3/4 flex-col items-center justify-center gap-2 bg-surface p-2 text-center text-xs text-muted">
                  <p>{t.interactions.lost}</p>
                  {canRemove && (
                    <button
                      type="button"
                      disabled={remove.isPending}
                      className="min-h-8 font-semibold text-ink underline"
                      onClick={() => remove.mutate(postId)}
                    >
                      {t.interactions.removeSaved}
                    </button>
                  )}
                </div>
              )}
            </li>
          );
        })}
      </ul>
      {noting && <SaveNote item={noting} onClose={() => setNoting(null)} />}
      <LoadMore query={query} />
    </>
  );
}
