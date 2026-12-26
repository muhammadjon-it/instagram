"use client";

import { Verified } from "@/shared/ui/Verified";
import { Hash } from "lucide-react";
import { FollowButton } from "@/features/profile/FollowButton";
import { formatCount } from "@/features/profile/format";
import { useLocale, useT } from "@/shared/i18n/LocaleProvider";
import { Avatar } from "@/shared/ui/Avatar";
import { SafeLink } from "@/shared/ui/SafeLink";
import type { FoundPerson, FoundTag } from "./useSearch";

const LINK =
  "flex min-h-15 min-w-0 flex-1 items-center gap-3 rounded-lg px-4 py-2 hover:bg-surface md:px-2";

export function PersonRow({
  person,
  onOpen,
}: {
  person: FoundPerson;
  onOpen: () => void;
}) {
  const t = useT();
  const { locale } = useLocale();
  const { username, displayName, followerCount, mutualCount, mutuals } = person;
  return (
    <li className="flex items-center gap-3 pr-4 md:pr-0">
      <SafeLink href={`/${username}`} onClick={onOpen} className={LINK}>
        <Avatar name={username} mediaId={person.avatarMediaId} />
        <span className="min-w-0 text-sm">
          <span className="flex items-center gap-1 font-semibold">
            <span className="truncate">{username}</span>
            <Verified on={person.verified} />
          </span>
          <span className="block truncate text-muted">
            {displayName && `${displayName} · `}
            {t.search.followers(formatCount(followerCount, locale))}
          </span>
          {mutualCount > 0 && (
            <span className="block truncate text-xs text-muted">
              {t.search.mutual(
                mutuals.join(", "),
                mutualCount - mutuals.length,
              )}
            </span>
          )}
        </span>
      </SafeLink>
      {!person.isMe && <FollowButton person={person} />}
    </li>
  );
}

export function TagRow({ row, onOpen }: { row: FoundTag; onOpen: () => void }) {
  const t = useT();
  const { locale } = useLocale();
  return (
    <SafeLink
      href={`/tags/${encodeURIComponent(row.tag)}`}
      onClick={onOpen}
      className={LINK}
    >
      <span className="flex size-11 shrink-0 items-center justify-center rounded-full border border-line">
        <Hash className="size-5" aria-hidden="true" />
      </span>
      <span className="min-w-0 text-sm">
        <span className="block truncate font-semibold">#{row.tag}</span>
        <span className="block text-muted">
          {t.search.posts(row.postCount, formatCount(row.postCount, locale))}
        </span>
      </span>
    </SafeLink>
  );
}
