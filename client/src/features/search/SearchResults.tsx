"use client";

import { useT } from "@/shared/i18n/LocaleProvider";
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
  if (!accounts.length && !tags.length && !posts.length)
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
