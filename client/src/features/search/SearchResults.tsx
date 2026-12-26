"use client";

import { MapPin } from "lucide-react";
import { placePath } from "@/features/posts/PostMeta";
import { AudioButton } from "@/features/reels/AudioButton";
import { audioTitle } from "@/features/reels/audioTitle";
import { useT } from "@/shared/i18n/LocaleProvider";
import { SafeLink } from "@/shared/ui/SafeLink";
import { PostGrid } from "@/features/interactions/ProfileGrid";
import { RowsSkeleton } from "@/features/interactions/RowsSkeleton";
import { LoadError } from "@/features/profile/LoadError";
import { LoadMore } from "@/features/profile/LoadMore";
import { GridSkeleton } from "@/features/profile/ProfileTabs";
import { PersonRow, TagRow } from "./ResultRows";
import {
  toItem,
  unique,
  useRemember,
  useSearch,
  type SearchType,
} from "./useSearch";

// q холӣ: чоп ҳанӯз давом дорад.
export function SearchResults({ q, type }: { q: string; type: SearchType }) {
  const t = useT();
  const remember = useRemember();
  const query = useSearch(q, type);
  if (!query.data)
    return query.error ? (
      <LoadError
        error={query.error}
        pending={query.isFetching}
        onRetry={() => query.refetch()}
      />
    ) : (
      <div role="status" aria-label={t.posts.loading}>
        {type === "posts" || type === "reels" ? (
          <GridSkeleton />
        ) : (
          <RowsSkeleton />
        )}
      </div>
    );
  const { pages } = query.data;
  const accounts = unique(
    pages.flatMap((page) => page.accounts ?? []),
    (row) => row.id,
  );
  const tags = unique(
    pages.flatMap((page) => page.tags ?? []),
    (row) => row.tag,
  );
  const posts = pages.flatMap((page) => page.posts ?? []);
  const places = pages.flatMap((page) => page.places ?? []);
  const tracks = pages.flatMap((page) => page.audio ?? []);
  if (
    !accounts.length &&
    !tags.length &&
    !posts.length &&
    !places.length &&
    !tracks.length
  )
    return (
      <p role="status" className="px-6 py-16 text-center text-muted">
        {t.search.empty}
      </p>
    );
  const heading = (name: SearchType) =>
    type === "top" && (
      <h2 className="px-4 pt-4 pb-1 font-bold md:px-0">
        {t.search.types[name]}
      </h2>
    );
  return (
    <>
      {accounts.length > 0 && (
        <section>
          {heading("accounts")}
          <ul>
            {accounts.map((person) => (
              <PersonRow
                key={person.id}
                person={person}
                onOpen={() => remember("ACCOUNT", person.id)}
              />
            ))}
          </ul>
        </section>
      )}
      {tags.length > 0 && (
        <section>
          {heading("tags")}
          <ul>
            {tags.map((row) => (
              <li key={row.tag}>
                <TagRow row={row} onOpen={() => remember("TAG", row.tag)} />
              </li>
            ))}
          </ul>
        </section>
      )}
      {places.length > 0 && (
        <ul>
          {places.map(({ name, postCount }) => (
            <li key={name}>
              <SafeLink
                href={placePath(name)}
                className="flex min-h-14 items-center gap-3 px-4 text-sm md:px-0"
              >
                <MapPin className="size-5 shrink-0" aria-hidden="true" />
                <span className="min-w-0">
                  <span className="block truncate font-semibold">{name}</span>
                  <span className="text-muted">
                    {t.search.posts(postCount, String(postCount))}
                  </span>
                </span>
              </SafeLink>
            </li>
          ))}
        </ul>
      )}
      {tracks.length > 0 && (
        <ul>
          {tracks.map((audio) => (
            <li
              key={audio.id}
              className="flex min-h-14 items-center gap-3 px-4 md:px-0"
            >
              <AudioButton audio={audio} />
              <SafeLink
                href={`/audio/${audio.id}`}
                className="min-w-0 flex-1 truncate py-2 text-sm font-semibold"
              >
                {audioTitle(t, audio)}
              </SafeLink>
            </li>
          ))}
        </ul>
      )}
      {posts.length > 0 && (
        <section>
          {heading("posts")}
          <PostGrid
            items={posts.map(toItem)}
            onOpen={(id) => remember("POST", id)}
          />
        </section>
      )}
      <LoadMore query={query} />
    </>
  );
}
