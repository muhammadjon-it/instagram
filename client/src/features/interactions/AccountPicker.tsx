"use client";

import type { UseMutationResult } from "@tanstack/react-query";
import { Search } from "lucide-react";
import { useDeferredValue, useEffect, useId, useState } from "react";
import { LoadError } from "@/features/profile/LoadError";
import { LoadMore } from "@/features/profile/LoadMore";
import type { ApiError } from "@/shared/api/client";
import { useT } from "@/shared/i18n/LocaleProvider";
import { Avatar } from "@/shared/ui/Avatar";
import { Button } from "@/shared/ui/button";
import { Input } from "@/shared/ui/input";
import { useFail, type Account } from "./api";
import { RowsSkeleton } from "./RowsSkeleton";

const PAUSE = 300;
export function useDebounced(value: string) {
  const [late, setLate] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setLate(value), PAUSE);
    return () => clearTimeout(timer);
  }, [value]);
  return useDeferredValue(late);
}

type ListName = "members" | "suggested";
type Query = {
  data?: { pages: { accounts: Account[] }[] };
  error: ApiError | Error | null;
  isFetching: boolean;
  refetch: () => unknown;
  hasNextPage: boolean;
  isFetchingNextPage: boolean;
  isFetchNextPageError: boolean;
  fetchNextPage: () => unknown;
};
type Words = {
  hint: string;
  search: string;
  members: string;
  suggested: string;
  empty: string;
  nobody: string;
  notFound: string;
  add: (name: string) => string;
  remove: (name: string) => string;
  addShort: string;
  removeShort: string;
};
type Props = {
  words: Words;
  useList: (list: ListName, q: string) => Query;
  useSet: () => UseMutationResult<
    unknown,
    ApiError,
    { id: string; on: boolean }
  >;
};

// Рӯйхати шахсии ҳисобҳо бо ҷустуҷӯ: Close Friends (008-AC37) ва Favorites (012-AC10).
export function AccountPicker(props: Props) {
  const { words } = props;
  const [text, setText] = useState("");
  const q = useDebounced(text.trim());
  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-ink/75">{words.hint}</p>
      <div className="relative">
        <Search
          className="pointer-events-none absolute top-3 left-4 size-5 text-muted"
          aria-hidden="true"
        />
        <Input
          type="search"
          value={text}
          aria-label={words.search}
          placeholder={words.search}
          className="pl-12"
          onChange={(event) => setText(event.target.value)}
        />
      </div>
      <List {...props} list="members" q={q} />
      <List {...props} list="suggested" q={q} />
    </div>
  );
}

function List({
  words,
  useList,
  useSet,
  list,
  q,
}: Props & { list: ListName; q: string }) {
  const id = useId();
  const fail = useFail();
  const query = useList(list, q);
  const set = useSet();
  const member = list === "members";
  const accounts = query.data?.pages.flatMap((page) => page.accounts);
  return (
    <section aria-labelledby={id}>
      <h2 id={id} className="pb-2 font-bold">
        {words[list]}
      </h2>
      {accounts ? (
        accounts.length ? (
          <ul>
            {accounts.map((account) => (
              <li
                key={account.id}
                className="flex min-h-15 items-center gap-3 py-2"
              >
                <Avatar
                  name={account.username}
                  mediaId={account.avatarMediaId}
                />
                <span className="min-w-0 flex-1 text-sm">
                  <span className="block truncate font-semibold">
                    {account.username}
                  </span>
                  <span className="block truncate text-muted">
                    {account.displayName}
                  </span>
                </span>
                <Button
                  variant={member ? "secondary" : "primary"}
                  pending={set.isPending && set.variables?.id === account.id}
                  aria-label={(member ? words.remove : words.add)(
                    account.username,
                  )}
                  onClick={() =>
                    set.mutate(
                      { id: account.id, on: !member },
                      { onError: fail },
                    )
                  }
                >
                  {member ? words.removeShort : words.addShort}
                </Button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="py-4 text-sm text-muted">
            {q ? words.notFound : member ? words.empty : words.nobody}
          </p>
        )
      ) : query.error ? (
        <LoadError
          error={query.error as ApiError}
          pending={query.isFetching}
          onRetry={() => query.refetch()}
        />
      ) : (
        <RowsSkeleton />
      )}
      <LoadMore query={query} />
    </section>
  );
}
