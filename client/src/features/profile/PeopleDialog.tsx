"use client";

import { Search } from "lucide-react";
import { useEffect, useState } from "react";
import { useT } from "@/shared/i18n/LocaleProvider";
import { Avatar } from "@/shared/ui/Avatar";
import { Button } from "@/shared/ui/button";
import { Dialog, DialogContent } from "@/shared/ui/dialog";
import { Input } from "@/shared/ui/input";
import { SafeLink } from "@/shared/ui/SafeLink";
import { Skeleton } from "@/shared/ui/skeleton";
import { ConfirmDialog, SMALL_DIALOG } from "./ConfirmDialog";
import { FollowButton } from "./FollowButton";
import { LoadError } from "./LoadError";
import { LoadMore } from "./LoadMore";
import {
  useDecideRequest,
  usePeople,
  useRemoveFollower,
  useRestrict,
  type PeopleKind,
  type Person,
  type Profile,
} from "./useProfile";

// Обуначиён, обунаҳо, дархостҳо ва ҳисобҳои басташуда: як равзана бо ҷустуҷӯ.
export function PeopleDialog({
  kind,
  profile,
  onClose,
}: {
  kind: PeopleKind;
  profile: Profile;
  onClose: () => void;
}) {
  const t = useT();
  const [text, setText] = useState("");
  const [search, setSearch] = useState("");
  useEffect(() => {
    const timer = setTimeout(() => setSearch(text.trim()), 250);
    return () => clearTimeout(timer);
  }, [text]);
  const people = usePeople(kind, profile.id, search);
  const items = people.data?.pages.flatMap((page) => page.items) ?? [];
  const title = {
    followers: t.profile.followersTitle,
    following: t.profile.followingTitle,
    requests: t.profile.requests,
    blocked: t.profile.blockedAccounts,
  }[kind];
  const empty = {
    followers: t.profile.followersEmpty,
    following: t.profile.followingEmpty,
    requests: t.profile.requestsEmpty,
    blocked: t.profile.blockedEmpty,
  }[kind];
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent title={title} className={SMALL_DIALOG}>
        <div className="relative mx-4 mt-4 mb-2">
          <Search
            className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted"
            aria-hidden="true"
          />
          <Input
            type="search"
            aria-label={t.profile.search}
            placeholder={t.profile.search}
            maxLength={100}
            className="border-transparent bg-surface pl-10"
            value={text}
            onChange={(event) => setText(event.target.value)}
          />
        </div>
        <div className="h-[50dvh] overflow-y-auto md:h-90">
          {people.isPending ? (
            <PeopleSkeleton />
          ) : people.isError && !people.data ? (
            <LoadError
              error={people.error}
              pending={people.isFetching}
              onRetry={() => people.refetch()}
            />
          ) : items.length === 0 && !people.hasNextPage ? (
            <p className="px-6 py-16 text-center text-muted">
              {search ? t.profile.searchEmpty : empty}
            </p>
          ) : (
            <ul>
              {items.map((person) => (
                <li
                  key={person.id}
                  className="flex min-h-15 items-center gap-3 px-4 py-2"
                >
                  <SafeLink
                    href={`/${person.username}`}
                    onNavigate={onClose}
                    className="flex min-w-0 flex-1 items-center gap-3 rounded-lg"
                  >
                    <Avatar
                      name={person.username}
                      mediaId={person.avatarMediaId}
                    />
                    <span className="min-w-0 text-sm">
                      <span className="block truncate font-semibold">
                        {person.username}
                      </span>
                      <span className="block truncate text-muted">
                        {person.displayName}
                      </span>
                    </span>
                  </SafeLink>
                  <PersonAction
                    kind={kind}
                    person={person}
                    isOwner={profile.isOwner}
                  />
                </li>
              ))}
            </ul>
          )}
          <LoadMore query={people} />
        </div>
      </DialogContent>
    </Dialog>
  );
}

function PersonAction({
  kind,
  person,
  isOwner,
}: {
  kind: PeopleKind;
  person: Person;
  isOwner: boolean;
}) {
  const t = useT();
  const { id } = person;
  const decide = useDecideRequest();
  const remove = useRemoveFollower();
  const restrict = useRestrict();
  const [asking, setAsking] = useState(false);
  if (person.isMe)
    return <span className="text-sm text-muted">{t.profile.you}</span>;
  if (kind === "requests")
    return (
      <div className="flex gap-2">
        <Button
          pending={decide.isPending && decide.variables.accepted}
          disabled={decide.isPending}
          onClick={() => decide.mutate({ id, accepted: true })}
        >
          {t.profile.confirm}
        </Button>
        <Button
          variant="secondary"
          pending={decide.isPending && !decide.variables.accepted}
          disabled={decide.isPending}
          onClick={() => decide.mutate({ id, accepted: false })}
        >
          {t.profile.reject}
        </Button>
      </div>
    );
  if (kind === "blocked")
    return (
      <Button
        variant="secondary"
        pending={restrict.isPending}
        onClick={() => restrict.mutate({ id, blocked: false })}
      >
        {t.profile.unblock}
      </Button>
    );
  if (kind === "followers" && isOwner)
    return (
      <>
        <Button variant="secondary" onClick={() => setAsking(true)}>
          {t.profile.remove}
        </Button>
        {asking && (
          <ConfirmDialog
            title={t.profile.removeTitle(person.username)}
            text={t.profile.removeHint}
            action={t.profile.remove}
            danger
            pending={remove.isPending}
            onConfirm={() => remove.mutate(id)}
            onClose={() => setAsking(false)}
          />
        )}
      </>
    );
  return <FollowButton person={person} />;
}

const PeopleSkeleton = () => (
  <div className="flex flex-col gap-4 px-4 py-2">
    {[1, 2, 3, 4].map((row) => (
      <div key={row} className="flex items-center gap-3">
        <Skeleton className="size-11 rounded-full" />
        <div className="flex flex-col gap-2">
          <Skeleton className="h-3 w-32" />
          <Skeleton className="h-3 w-24" />
        </div>
      </div>
    ))}
  </div>
);
