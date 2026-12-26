"use client";

import { LoadError } from "@/features/profile/LoadError";
import { useT } from "@/shared/i18n/LocaleProvider";
import { Avatar } from "@/shared/ui/Avatar";
import { SafeLink } from "@/shared/ui/SafeLink";
import { Skeleton } from "@/shared/ui/skeleton";
import { FollowText } from "./FollowText";
import { useSuggestions, type Suggestion } from "./useSuggestions";

// Панели рост дар Home: 5 ҳисоб (012-AC8, 012-AC9).
export function SuggestedPanel() {
  const t = useT();
  const { data, error } = useSuggestions();
  // Бе тавсия ё бо хато Home пурра кор мекунад, пас ин ҷо паём лозим нест.
  if (error || data?.accounts.length === 0) return null;
  return (
    <section aria-label={t.explore.suggested} className="mt-7">
      <div className="flex justify-between font-semibold">
        <h2 className="text-sm/[18px]">{t.explore.suggested}</h2>
        <SafeLink
          href="/explore/people"
          className="text-xs/[18px] hover:opacity-60"
        >
          {t.explore.all}
        </SafeLink>
      </div>
      <Rows accounts={data?.accounts.slice(0, 5)} />
    </section>
  );
}

export function SuggestedPage() {
  const t = useT();
  const { data, error, isFetching, refetch } = useSuggestions();
  return (
    <div className="mx-auto w-full max-w-[600px] px-4 py-6">
      <h1 className="font-semibold">{t.explore.suggested}</h1>
      {!data && error ? (
        <LoadError
          error={error}
          pending={isFetching}
          onRetry={() => refetch()}
        />
      ) : data?.accounts.length === 0 ? (
        <p className="py-10 text-center text-muted">{t.explore.empty}</p>
      ) : (
        <Rows accounts={data?.accounts} />
      )}
    </div>
  );
}

function Rows({ accounts }: { accounts?: Suggestion[] }) {
  const t = useT();
  if (!accounts)
    return (
      <div data-skeleton className="mt-1">
        {[1, 2, 3, 4, 5].map((key) => (
          <div key={key} className="flex h-15 items-center gap-3">
            <Skeleton className="size-11 rounded-full" />
            <div className="flex flex-col gap-2">
              <Skeleton className="h-3 w-28" />
              <Skeleton className="h-2.5 w-36" />
            </div>
          </div>
        ))}
      </div>
    );
  return (
    <ul className="mt-1">
      {accounts.map((account) => {
        const { id, username, avatarMediaId, followedBy, mutualCount } =
          account;
        return (
          <li key={id} className="flex h-15 items-center gap-3">
            <SafeLink
              href={`/${username}`}
              className="flex min-w-0 flex-1 items-center gap-3"
            >
              <Avatar name={username} mediaId={avatarMediaId} />
              <span className="min-w-0">
                <span className="block truncate text-sm/[18px] font-semibold">
                  {username}
                </span>
                <span className="block truncate text-xs/4 text-muted">
                  {followedBy
                    ? t.explore.followedBy(followedBy, mutualCount - 1)
                    : t.explore.suggested}
                </span>
              </span>
            </SafeLink>
            <FollowText account={account} className="min-h-8 text-xs" />
          </li>
        );
      })}
    </ul>
  );
}
