"use client";

import { useMe } from "@/features/auth/session";
import { postPath } from "@/features/posts/api";
import { Thumb } from "@/features/posts/Thumb";
import { formatCount } from "@/features/profile/format";
import { LoadError } from "@/features/profile/LoadError";
import { formatDate } from "@/shared/i18n/dates";
import { useLocale, useT } from "@/shared/i18n/LocaleProvider";
import { Button } from "@/shared/ui/button";
import { SafeLink } from "@/shared/ui/SafeLink";
import { usePostNumbers, type PostNumbers } from "./api";
import { formatShare, formatWatch } from "./format";
import { BusinessOnly, InsightsPage } from "./Page";
import { Stat, Stats, StatsSkeleton } from "./Stats";

// Омори як пост ё Reel аз рӯзи нашр (R-126, R-087).
export function PostInsights({ id }: { id: string }) {
  const t = useT();
  return (
    <BusinessOnly>
      <InsightsPage title={t.business.insights} back="/business">
        <Content id={id} />
      </InsightsPage>
    </BusinessOnly>
  );
}

function Content({ id }: { id: string }) {
  const t = useT();
  const { data, error, isFetching, refetch } = usePostNumbers(id);
  if (error)
    return error.status === 403 ? (
      <p role="alert" className="py-16 text-center">
        {t.posts.unavailable}
      </p>
    ) : (
      <LoadError error={error} pending={isFetching} onRetry={() => refetch()} />
    );
  if (!data)
    return (
      <div role="status" aria-label={t.business.loading}>
        <StatsSkeleton />
      </div>
    );
  return <Numbers data={data} />;
}

function Numbers({ data }: { data: PostNumbers }) {
  const t = useT();
  const { locale } = useLocale();
  const { timeZone } = useMe();
  const { post } = data;
  const count = (value: number) => formatCount(value, locale);
  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center gap-4">
        {post.media[0] && (
          <Thumb
            media={post.media[0]}
            className="h-24 w-18 shrink-0 rounded-lg"
          />
        )}
        <div className="min-w-0 text-sm">
          <p className="line-clamp-2 font-semibold break-words">
            {post.caption || t.business.noCaption}
          </p>
          <p className="text-muted">
            {formatDate(new Date(post.publishedAt!), locale, timeZone)}
            {post.state === "ARCHIVED" && ` · ${t.business.archived}`}
          </p>
          <Button asChild variant="secondary" className="mt-2">
            <SafeLink href={postPath(post)}>{t.business.openPost}</SafeLink>
          </Button>
        </div>
      </div>
      <Stats>
        <Stat
          label={t.business.views}
          hint={t.business.viewsHint}
          value={count(data.views)}
        />
        <Stat
          label={t.business.reach}
          hint={t.business.reachHint}
          value={count(data.reach)}
        />
        <Stat
          wide
          label={t.business.engagement}
          hint={t.business.engagementHint}
          value={count(data.engagement)}
        />
        {(["likes", "comments", "shares", "saves"] as const).map((key) => (
          <Stat key={key} label={t.business[key]} value={count(data[key])} />
        ))}
        <Stat
          wide={data.watchedMs === undefined}
          label={t.business.reposts}
          value={count(data.reposts)}
        />
        {data.watchedMs !== undefined && (
          <>
            <Stat label={t.business.follows} value={count(data.follows ?? 0)} />
            <Stat
              label={t.business.watched}
              value={formatWatch(data.watchedMs, t)}
            />
            <Stat
              label={t.business.completed}
              hint={t.business.completedHint}
              value={formatShare(data.completedShare ?? 0, locale)}
            />
          </>
        )}
      </Stats>
    </div>
  );
}
