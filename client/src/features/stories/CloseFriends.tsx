"use client";

import { Search } from "lucide-react";
import { useDeferredValue, useEffect, useState } from "react";
import { useFail } from "@/features/interactions/api";
import { RowsSkeleton } from "@/features/interactions/RowsSkeleton";
import { LoadError } from "@/features/profile/LoadError";
import { LoadMore } from "@/features/profile/LoadMore";
import { useT } from "@/shared/i18n/LocaleProvider";
import { Avatar } from "@/shared/ui/Avatar";
import { Button } from "@/shared/ui/button";
import { Dialog, DialogContent } from "@/shared/ui/dialog";
import { Input } from "@/shared/ui/input";
import { useCloseFriends, useSetCloseFriend, type FriendList } from "./api";

const PAUSE = 300;
export function useDebounced(value: string) {
  const [late, setLate] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setLate(value), PAUSE);
    return () => clearTimeout(timer);
  }, [value]);
  return useDeferredValue(late);
}

// Рӯйхат танҳо ба соҳибаш маълум аст (008-AC37). Дар Settings ва аз дохили сохтани Story.
export function CloseFriends() {
  const t = useT();
  const words = t.stories.friends;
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
      <List list="members" q={q} />
      <List list="suggested" q={q} />
    </div>
  );
}

function List({ list, q }: { list: FriendList; q: string }) {
  const t = useT();
  const words = t.stories.friends;
  const fail = useFail();
  const query = useCloseFriends(list, q);
  const set = useSetCloseFriend();
  const member = list === "members";
  const accounts = query.data?.pages.flatMap((page) => page.accounts);
  return (
    <section aria-labelledby={`friends-${list}`}>
      <h2 id={`friends-${list}`} className="pb-2 font-bold">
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
          error={query.error}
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

export function CloseFriendsDialog({ onClose }: { onClose: () => void }) {
  const t = useT();
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent title={t.stories.closeFriends} className="md:w-[440px]">
        <div className="p-4">
          <CloseFriends />
        </div>
      </DialogContent>
    </Dialog>
  );
}
