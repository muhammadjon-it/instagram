"use client";

import { ChevronRight } from "lucide-react";
import { useMe } from "@/features/auth/session";
import { Thumb } from "@/features/posts/Thumb";
import { formatCount } from "@/features/profile/format";
import { LoadError } from "@/features/profile/LoadError";
import { LoadMore } from "@/features/profile/LoadMore";
import type { ApiError } from "@/shared/api/client";
import { formatDate } from "@/shared/i18n/dates";
import { useLocale, useT } from "@/shared/i18n/LocaleProvider";
import { SafeLink } from "@/shared/ui/SafeLink";
import { Skeleton } from "@/shared/ui/skeleton";
import { usePostsNumbers } from "./api";

export function ContentList() {
  const t = useT();
  const { locale } = useLocale();
  const { timeZone } = useMe();
  const query = usePostsNumbers();
  const items = query.data?.pages.flatMap((page) => page.items);
  return (
    <section aria-labelledby="content" className="mt-8">
      <h2 id="content" className="font-bold">
        {t.business.content}
      </h2>
      <p className="mb-3 text-sm text-muted">{t.business.contentHint}</p>
      {!items ? (
        query.error ? (
          <LoadError
            error={query.error as ApiError}
            pending={query.isFetching}
            onRetry={() => query.refetch()}
          />
        ) : (
          <div role="status" aria-label={t.business.loading}>
            {[1, 2, 3].map((i) => (
              <Skeleton key={i} className="mb-2 h-18 rounded-xl" />
            ))}
          </div>
        )
      ) : items.length ? (
        <ul>
          {items.map(({ post, views, engagement }) => {
            const date = formatDate(
              new Date(post.publishedAt!),
              locale,
              timeZone,
            );
            return (
              <li key={post.id}>
                <SafeLink
                  href={`/business/posts/${post.id}`}
                  className="-mx-2 flex items-center gap-3 rounded-xl p-2 hover:bg-surface"
                >
                  <span className="sr-only">
                    {t.business.openInsights(date)}
                  </span>
                  {post.media[0] && (
                    <Thumb
                      media={post.media[0]}
                      className="size-14 shrink-0 rounded-lg"
                    />
                  )}
                  <span className="min-w-0 flex-1 text-sm">
                    <span className="block truncate font-semibold">
                      {post.caption || t.business.noCaption}
                    </span>
                    <span className="block text-muted">
                      {date}
                      {post.state === "ARCHIVED" && ` · ${t.business.archived}`}
                    </span>
                    <span className="block text-ink/75">
                      {t.business.views}: {formatCount(views, locale)} ·{" "}
                      {t.business.engagement}: {formatCount(engagement, locale)}
                    </span>
                  </span>
                  <ChevronRight
                    className="size-5 shrink-0"
                    aria-hidden="true"
                  />
                </SafeLink>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="py-10 text-center text-muted">{t.business.noContent}</p>
      )}
      <LoadMore query={query} />
    </section>
  );
}
