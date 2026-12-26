"use client";

import { useState } from "react";
import { AdsSection } from "@/features/ads/AdsSection";
import { useMe } from "@/features/auth/session";
import { formatCount } from "@/features/profile/format";
import { LoadError } from "@/features/profile/LoadError";
import { useLocale, useT } from "@/shared/i18n/LocaleProvider";
import { PERIODS, useSummary, type Period, type Summary } from "./api";
import { ContentList } from "./ContentList";
import { formatChange } from "./format";
import { BusinessOnly, InsightsPage } from "./Page";
import { Stat, Stats, StatsSkeleton } from "./Stats";

// Professional Dashboard, суроға /business (R-022, R-126).
export function Dashboard() {
  const t = useT();
  const { username } = useMe();
  return (
    <BusinessOnly>
      <InsightsPage title={t.business.dashboard} back={`/${username}`}>
        <Overview />
        <AdsSection />
        <ContentList />
      </InsightsPage>
    </BusinessOnly>
  );
}

function Overview() {
  const t = useT();
  const [period, setPeriod] = useState<Period>("week");
  const { data, error, isFetching, isPlaceholderData, refetch } =
    useSummary(period);
  return (
    <>
      <fieldset className="flex rounded-xl bg-surface p-1">
        <legend className="sr-only">{t.business.period}</legend>
        {PERIODS.map((value) => (
          <label
            key={value}
            className="flex min-h-11 flex-1 cursor-pointer items-center justify-center rounded-lg text-sm font-semibold has-checked:bg-bg has-checked:shadow-sm has-focus-visible:outline-2 has-focus-visible:outline-primary"
          >
            <input
              type="radio"
              name="period"
              className="sr-only"
              checked={value === period}
              onChange={() => setPeriod(value)}
            />
            {t.business.periods[value]}
          </label>
        ))}
      </fieldset>
      <p className="mt-2 mb-4 text-center text-sm text-muted">
        {t.business.periodHints[period]}
      </p>
      {error ? (
        <LoadError
          error={error}
          pending={isFetching}
          onRetry={() => refetch()}
        />
      ) : data ? (
        // Ҳангоми ивази давра рақамҳои пештара каме шаффофанд, то ҷавоб ояд.
        <div
          aria-busy={isPlaceholderData}
          className={isPlaceholderData ? "opacity-50" : undefined}
        >
          <Numbers data={data} />
        </div>
      ) : (
        <div role="status" aria-label={t.business.loading}>
          <StatsSkeleton />
        </div>
      )}
    </>
  );
}

function Numbers({ data }: { data: Summary }) {
  const t = useT();
  const { locale } = useLocale();
  const count = (value: number) => formatCount(value, locale);
  return (
    <div className="flex flex-col gap-6">
      <section aria-label={t.business.overview}>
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
        </Stats>
      </section>
      <section aria-label={t.business.engagement}>
        <Stats>
          <Stat
            wide
            label={t.business.engagement}
            hint={t.business.engagementHint}
            value={count(data.engagement)}
          />
          {(["likes", "comments", "shares", "saves"] as const).map((key) => (
            <Stat key={key} label={t.business[key]} value={count(data[key])} />
          ))}
        </Stats>
      </section>
      <section aria-labelledby="audience">
        <h2 id="audience" className="mb-3 font-bold">
          {t.business.audience}
        </h2>
        <Stats>
          <Stat
            label={t.business.profileViews}
            value={count(data.profileViews)}
          />
          <Stat
            label={t.business.growth}
            value={formatChange(data.followers.net, locale)}
          />
          <Stat
            label={t.business.gained}
            value={count(data.followers.gained)}
          />
          <Stat label={t.business.lost} value={count(data.followers.lost)} />
        </Stats>
      </section>
    </div>
  );
}
