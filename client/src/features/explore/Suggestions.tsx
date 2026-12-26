"use client";

import { X } from "lucide-react";
import { RowsSkeleton } from "@/features/interactions/RowsSkeleton";
import { useRefused } from "@/features/interactions/hiddenStore";
import { FollowButton } from "@/features/profile/FollowButton";
import { LoadError } from "@/features/profile/LoadError";
import { LoadMore } from "@/features/profile/LoadMore";
import { useT } from "@/shared/i18n/LocaleProvider";
import { Avatar } from "@/shared/ui/Avatar";
import { Button } from "@/shared/ui/button";
import { SafeLink } from "@/shared/ui/SafeLink";
import { useSuggest, useSuggestions, type Suggestion } from "./api";

export const PEOPLE = "/explore/people";

export function useReason() {
  const words = useT().explore.reason;
  return ({ reason: { kind, usernames, count } }: Suggestion) =>
    kind === "MUTUAL"
      ? words.MUTUAL(usernames, count - usernames.length)
      : words[kind];
}

export const SeeAll = () => (
  <SafeLink
    href={PEOPLE}
    className="flex min-h-11 items-center text-sm font-semibold hover:text-muted"
  >
    {useT().explore.seeAll}
  </SafeLink>
);

// ✕ ҳамон Don't suggest аст (012-AC16).
function RefuseButton({
  account,
  className,
}: {
  account: Suggestion;
  className?: string;
}) {
  const t = useT();
  const suggest = useSuggest();
  return (
    <Button
      variant="ghost"
      size="icon"
      className={className}
      aria-label={t.explore.noSuggest(account.username)}
      pending={suggest.isPending}
      onClick={() => suggest.mutate({ id: account.id, on: false })}
    >
      <X className="size-4 text-muted" aria-hidden="true" />
    </Button>
  );
}
function Refused({ account }: { account: Suggestion }) {
  const t = useT();
  const suggest = useSuggest();
  return (
    <>
      <p role="status" className="min-w-0 flex-1 text-sm break-words">
        {t.explore.refused(account.username)}
      </p>
      <Button
        variant="secondary"
        pending={suggest.isPending}
        onClick={() => suggest.mutate({ id: account.id, on: true })}
      >
        {t.interactions.undo}
      </Button>
    </>
  );
}

// Сатри ҳисоб: панели рост, лентаи холӣ ва See All. refusable: бо ✕.
export function SuggestionRow({
  account,
  refusable = false,
}: {
  account: Suggestion;
  refusable?: boolean;
}) {
  const reason = useReason();
  const refused = useRefused((state) => state[account.id]);
  return (
    <li className="flex min-h-15 items-center gap-3 py-1.5">
      {refused ? (
        <Refused account={account} />
      ) : (
        <>
          <SafeLink
            href={`/${account.username}`}
            className="flex min-w-0 flex-1 items-center gap-3 rounded-lg"
          >
            <Avatar name={account.username} mediaId={account.avatarMediaId} />
            <span className="min-w-0 text-sm">
              <span className="block truncate font-semibold">
                {account.username}
              </span>
              <span className="line-clamp-2 text-xs break-words text-muted">
                {reason(account)}
              </span>
            </span>
          </SafeLink>
          <FollowButton person={{ ...account, isMe: false }} />
          {refusable && <RefuseButton account={account} />}
        </>
      )}
    </li>
  );
}

// Рӯйхати кӯтоҳ: дар панели рост ва барои корбари нав.
export function SuggestionList({ size }: { size: number }) {
  const t = useT();
  const { data, error, isFetching, refetch } = useSuggestions();
  if (!data)
    return error ? (
      <LoadError error={error} pending={isFetching} onRetry={() => refetch()} />
    ) : (
      <RowsSkeleton />
    );
  const accounts = data.pages[0].accounts.slice(0, size);
  return accounts.length ? (
    <ul className="text-left">
      {accounts.map((account) => (
        <SuggestionRow key={account.id} account={account} />
      ))}
    </ul>
  ) : (
    <p className="py-4 text-sm text-muted">{t.explore.noPeople}</p>
  );
}

// Блоки байни постҳои For You: кортҳо паҳлӯ ба паҳлӯ ҳаракат мекунанд.
export function SuggestionCards() {
  const t = useT();
  const reason = useReason();
  const refused = useRefused();
  const accounts = useSuggestions().data?.pages[0].accounts;
  if (!accounts?.length) return null;
  return (
    <section
      aria-label={t.explore.suggested}
      className="border-b border-line bg-surface py-3"
    >
      <div className="flex items-center justify-between px-4">
        <h2 className="text-sm font-semibold">{t.explore.suggested}</h2>
        <SeeAll />
      </div>
      <ul className="flex gap-2 overflow-x-auto px-4 pb-1">
        {accounts.map((account) => (
          <li
            key={account.id}
            className="relative flex w-40 shrink-0 flex-col items-center justify-center gap-2 rounded-lg border border-line bg-bg px-3 py-4 text-center"
          >
            {refused[account.id] ? (
              <Refused account={account} />
            ) : (
              <>
                <RefuseButton
                  account={account}
                  className="absolute top-0 right-0"
                />
                <SafeLink
                  href={`/${account.username}`}
                  className="flex w-full flex-col items-center gap-1 rounded-lg text-sm"
                >
                  <Avatar
                    name={account.username}
                    mediaId={account.avatarMediaId}
                    className="size-16 text-2xl"
                  />
                  <span className="w-full truncate pt-1 font-semibold">
                    {account.username}
                  </span>
                  <span className="line-clamp-2 min-h-8 w-full text-xs break-words text-muted">
                    {reason(account)}
                  </span>
                </SafeLink>
                <FollowButton person={{ ...account, isMe: false }} />
              </>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

// See All (012-AC16).
export function SuggestedPeople() {
  const t = useT();
  const query = useSuggestions();
  const accounts = query.data?.pages.flatMap((page) => page.accounts);
  return (
    <div className="mx-auto w-full max-w-[600px] px-4 pt-4 pb-6 md:pt-8">
      <h1 className="pb-2 text-base font-bold">{t.explore.suggested}</h1>
      {accounts ? (
        accounts.length ? (
          <ul>
            {[...new Map(accounts.map((row) => [row.id, row])).values()].map(
              (account) => (
                <SuggestionRow key={account.id} account={account} refusable />
              ),
            )}
          </ul>
        ) : (
          <p className="py-10 text-center text-muted">{t.explore.noPeople}</p>
        )
      ) : query.error ? (
        <LoadError
          error={query.error}
          pending={query.isFetching}
          onRetry={() => query.refetch()}
        />
      ) : (
        <RowsSkeleton />
      )}
      <LoadMore query={query} />
    </div>
  );
}
