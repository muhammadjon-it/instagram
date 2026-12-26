"use client";

import { useInfiniteQuery } from "@tanstack/react-query";
import { cn } from "cn";
import { ImageOff } from "lucide-react";
import { useState } from "react";
import { useMe } from "@/features/auth/session";
import { postPath, type Media, type Post } from "@/features/posts/api";
import { Thumb } from "@/features/posts/Thumb";
import { LoadError } from "@/features/profile/LoadError";
import { LoadMore } from "@/features/profile/LoadMore";
import { api } from "@/shared/api/client";
import { formatAgo } from "@/shared/i18n/dates";
import { useLocale, useT } from "@/shared/i18n/LocaleProvider";
import { SafeLink } from "@/shared/ui/SafeLink";
import { SettingsSkeleton } from "./SettingsSkeleton";

const kinds = ["likes", "comments"] as const;
type Kind = (typeof kinds)[number];
type Item = {
  id: string;
  createdAt: string;
  text: string | null;
  // null: мавод нест шудааст ё дигар дастрас нест.
  post:
    | (Pick<Post, "id" | "kind"> & { username: string; media: Media | null })
    | null;
};
type Page = { items: Item[]; nextCursor: string | null };

// Settings → Your Activity (005-AC34).
export function ActivitySection() {
  const t = useT();
  const words = t.settings.activity;
  const [kind, setKind] = useState<Kind>("likes");
  return (
    <div className="flex flex-col gap-4">
      <div
        role="group"
        aria-label={t.settings.sections.activity.title}
        className="flex flex-wrap gap-2"
      >
        {kinds.map((name) => (
          <button
            key={name}
            type="button"
            aria-pressed={kind === name}
            onClick={() => setKind(name)}
            className={cn(
              "h-8 rounded-full px-4 text-sm font-semibold",
              kind === name ? "bg-ink text-bg" : "bg-secondary hover:bg-line",
            )}
          >
            {words[name]}
          </button>
        ))}
      </div>
      <List key={kind} kind={kind} />
    </div>
  );
}

const ROW = "flex min-h-18 items-center gap-3 rounded-xl px-2 py-2";

function List({ kind }: { kind: Kind }) {
  const t = useT();
  const { locale } = useLocale();
  const { timeZone } = useMe();
  const words = t.settings.activity;
  const query = useInfiniteQuery({
    queryKey: ["activity", kind],
    queryFn: ({ pageParam }) =>
      api<Page>(
        `/settings/activity/${kind}${pageParam ? `?cursor=${pageParam}` : ""}`,
      ),
    initialPageParam: null as string | null,
    getNextPageParam: (page) => page.nextCursor,
    // Дастрасӣ ба мавод метавонад иваз шавад: нусхаи кӯҳна нишон дода намешавад.
    staleTime: 0,
    gcTime: 0,
  });
  if (!query.data)
    return query.error ? (
      <LoadError
        error={query.error}
        pending={query.isFetching}
        onRetry={() => query.refetch()}
      />
    ) : (
      <SettingsSkeleton />
    );
  const items = query.data.pages.flatMap((page) => page.items);
  if (!items.length)
    return (
      <p role="status" className="py-16 text-center text-muted">
        {kind === "likes" ? words.noLikes : words.noComments}
      </p>
    );
  return (
    <>
      <ul aria-label={words[kind]}>
        {items.map(({ id, createdAt, text, post }) => {
          const time = (
            <span className="shrink-0 text-xs text-muted">
              {formatAgo(new Date(createdAt), locale, undefined, timeZone)}
            </span>
          );
          return (
            <li key={id}>
              {post ? (
                <SafeLink
                  href={postPath(post)}
                  className={cn(ROW, "hover:bg-surface")}
                >
                  {post.media ? (
                    <Thumb
                      media={post.media}
                      className="size-14 shrink-0 rounded-md"
                    />
                  ) : (
                    <span className="size-14 shrink-0 rounded-md bg-secondary" />
                  )}
                  <span className="min-w-0 flex-1 text-sm">
                    <span className="block truncate font-semibold">
                      {post.username}
                    </span>
                    {text && (
                      <span className="line-clamp-2 break-words text-ink/75">
                        {text}
                      </span>
                    )}
                  </span>
                  {time}
                </SafeLink>
              ) : (
                <div className={cn(ROW, "text-muted")}>
                  <span className="flex size-14 shrink-0 items-center justify-center rounded-md bg-secondary">
                    <ImageOff className="size-5" aria-hidden="true" />
                  </span>
                  <span className="min-w-0 flex-1 text-sm">
                    {t.interactions.lost}
                  </span>
                  {time}
                </div>
              )}
            </li>
          );
        })}
      </ul>
      <LoadMore query={query} />
    </>
  );
}
