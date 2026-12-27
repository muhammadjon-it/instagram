"use client";

import { Search } from "lucide-react";
import { useDeferredValue, useState } from "react";
import { useMe } from "@/features/auth/session";
import { RowsSkeleton } from "@/features/interactions/RowsSkeleton";
import { LoadError } from "@/features/profile/LoadError";
import { LoadMore } from "@/features/profile/LoadMore";
import { useT } from "@/shared/i18n/LocaleProvider";
import { Avatar } from "@/shared/ui/Avatar";
import { Button } from "@/shared/ui/button";
import { Input } from "@/shared/ui/input";
import { SafeLink } from "@/shared/ui/SafeLink";
import { useDecide, useUsers, type User } from "./api";
import { ReasonDialog } from "./ReasonDialog";
import { Badge } from "./ReportView";

export function Users() {
  const t = useT();
  const [text, setText] = useState("");
  const [banned, setBanned] = useState(false);
  const [asking, setAsking] = useState<User | null>(null);
  const query = useUsers(useDeferredValue(text.trim()), banned);
  const decide = useDecide();
  const users = query.data?.pages.flatMap((page) => page.users);
  return (
    <section
      aria-label={t.admin.tabs.users}
      className="rounded-2xl border border-line"
    >
      <div className="flex flex-wrap items-center gap-3 border-b border-line p-3">
        <div className="relative min-w-60 flex-1">
          <Search
            className="absolute top-1/2 left-4 size-4 -translate-y-1/2 text-muted"
            aria-hidden="true"
          />
          <Input
            type="search"
            aria-label={t.admin.search}
            placeholder={t.admin.search}
            maxLength={60}
            value={text}
            onChange={(event) => setText(event.target.value)}
            className="pl-11"
          />
        </div>
        <label className="flex min-h-11 cursor-pointer items-center gap-2 text-sm">
          <input
            type="checkbox"
            className="size-5 accent-primary"
            checked={banned}
            onChange={(event) => setBanned(event.target.checked)}
          />
          {t.admin.onlyBanned}
        </label>
      </div>
      {!users ? (
        query.error ? (
          <LoadError
            error={query.error}
            pending={query.isFetching}
            onRetry={() => query.refetch()}
          />
        ) : (
          <RowsSkeleton />
        )
      ) : users.length ? (
        <ul>
          {users.map((user) => (
            <Row
              key={user.id}
              user={user}
              pending={decide.isPending}
              onBan={() => setAsking(user)}
              onUnban={() => decide.mutate({ action: "UNBAN", id: user.id })}
            />
          ))}
        </ul>
      ) : (
        <p className="px-6 py-16 text-center text-muted">{t.admin.nothing}</p>
      )}
      <LoadMore query={query} />
      {asking && (
        <ReasonDialog
          title={t.admin.banTitle(asking.username)}
          text={t.admin.banText}
          action={t.admin.ban}
          pending={decide.isPending}
          onConfirm={(reason) =>
            decide.mutate(
              { action: "BAN", id: asking.id, reason },
              { onSettled: () => setAsking(null) },
            )
          }
          onClose={() => setAsking(null)}
        />
      )}
    </section>
  );
}

function Row({
  user,
  pending,
  onBan,
  onUnban,
}: {
  user: User;
  pending: boolean;
  onBan: () => void;
  onUnban: () => void;
}) {
  const t = useT();
  const { id: me } = useMe();
  const isBanned = user.state === "BANNED";
  return (
    <li className="flex flex-wrap items-center gap-3 border-b border-line px-4 py-3 last:border-0">
      <SafeLink
        href={`/${user.username}`}
        className="flex min-w-0 flex-1 basis-52 items-center gap-3 rounded-lg"
      >
        <Avatar name={user.username} mediaId={user.avatarMediaId} />
        <span className="min-w-0 text-sm">
          <span className="block truncate font-semibold">{user.username}</span>
          <span className="block truncate text-muted">{user.displayName}</span>
        </span>
      </SafeLink>
      <span className="flex items-center gap-4 text-sm text-muted">
        <span>
          <b className="text-ink">{user.posts}</b> {t.admin.posts}
        </span>
        <span className={user.reports ? "text-danger-ink" : undefined}>
          <b>{user.reports}</b> {t.admin.reports}
        </span>
      </span>
      {user.isAdmin && (
        <span className="rounded-full bg-primary/15 px-2.5 py-0.5 text-xs font-semibold text-link">
          {t.admin.admin}
        </span>
      )}
      {isBanned && <Badge>{t.admin.banned}</Badge>}
      {!user.isAdmin &&
        user.id !== me &&
        (isBanned ? (
          <Button
            variant="secondary"
            className="h-10"
            disabled={pending}
            onClick={onUnban}
          >
            {t.admin.unban}
          </Button>
        ) : (
          ["ACTIVE", "DEACTIVATED"].includes(user.state) && (
            <Button
              variant="outline"
              className="h-10 text-danger-ink"
              disabled={pending}
              onClick={onBan}
            >
              {t.admin.ban}
            </Button>
          )
        ))}
    </li>
  );
}
