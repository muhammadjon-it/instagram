"use client";

import { Thumb } from "@/features/posts/Thumb";
import { useMe } from "@/features/auth/session";
import { formatDate } from "@/shared/i18n/dates";
import { useLocale, useT } from "@/shared/i18n/LocaleProvider";
import { Button } from "@/shared/ui/button";
import { Skeleton } from "@/shared/ui/skeleton";
import { useCabinet, useChangeAd } from "./api";

// Холҳо ва таблиғҳо дар панели Business (R-230, R-233).
export function AdsSection() {
  const t = useT();
  const words = t.ads;
  const { locale } = useLocale();
  const { timeZone } = useMe();
  const { data } = useCabinet();
  const change = useChangeAd();
  if (!data) return <Skeleton className="my-6 h-32" />;
  return (
    <section aria-label={words.title} className="my-8 flex flex-col gap-3">
      <h2 className="font-bold">{words.title}</h2>
      <div className="rounded-xl bg-surface px-4 py-3 text-sm">
        <p className="font-semibold">{words.balance(data.balance)}</p>
        <p className="text-muted">{words.balanceHint}</p>
        <p className="text-muted">{words.demo}</p>
      </div>
      {!data.ads.length && <p className="text-sm text-muted">{words.empty}</p>}
      <ul className="flex flex-col gap-2">
        {data.ads.map((ad) => (
          <li
            key={ad.id}
            className="flex flex-wrap items-center gap-3 rounded-xl border border-line p-3 text-sm"
          >
            {ad.media[0] && (
              <Thumb media={ad.media[0]} className="size-14 rounded-md" />
            )}
            <p className="min-w-0 flex-1">
              <span className="block font-semibold">
                {words.states[ad.state]} · {words.goals[ad.goal]}
              </span>
              <span className="block text-muted">
                {words.spent(ad.spent, ad.budget)}
              </span>
            </p>
            {ad.state !== "ENDED" && (
              <span className="flex gap-2">
                <Button
                  variant="secondary"
                  disabled={change.isPending}
                  onClick={() =>
                    change.mutate({
                      id: ad.id,
                      state: ad.state === "ACTIVE" ? "PAUSED" : "ACTIVE",
                    })
                  }
                >
                  {ad.state === "ACTIVE" ? words.pause : words.resume}
                </Button>
                <Button
                  variant="secondary"
                  className="text-danger-ink"
                  disabled={change.isPending}
                  onClick={() => change.mutate({ id: ad.id, state: "ENDED" })}
                >
                  {words.stop}
                </Button>
              </span>
            )}
          </li>
        ))}
      </ul>
      <details className="text-sm">
        <summary className="flex min-h-11 cursor-pointer items-center font-semibold">
          {words.history}
        </summary>
        <ul>
          {data.history.map((row) => (
            <li key={row.id} className="flex justify-between gap-3 py-1.5">
              <span>
                {words.kinds[row.kind]}{" "}
                <span className="text-muted">
                  {formatDate(new Date(row.createdAt), locale, timeZone)}
                </span>
              </span>
              <span className="font-semibold">
                {row.amount > 0 ? `+${row.amount}` : row.amount}
              </span>
            </li>
          ))}
        </ul>
      </details>
    </section>
  );
}
