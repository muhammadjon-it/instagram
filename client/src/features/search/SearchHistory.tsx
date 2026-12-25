"use client";

import { X } from "lucide-react";
import { useState } from "react";
import { RowsSkeleton } from "@/features/interactions/RowsSkeleton";
import { ConfirmDialog } from "@/features/profile/ConfirmDialog";
import { LoadError } from "@/features/profile/LoadError";
import { useT } from "@/shared/i18n/LocaleProvider";
import { Avatar } from "@/shared/ui/Avatar";
import { Button } from "@/shared/ui/button";
import { SafeLink } from "@/shared/ui/SafeLink";
import { TagRow } from "./ResultRows";
import {
  useForget,
  useHistory,
  useRemember,
  type HistoryItem,
} from "./useSearch";

// Таърихи шахсӣ (R-058). Clear All танҳо баъди тасдиқ пок мекунад.
export function SearchHistory() {
  const t = useT();
  const { data, error, isFetching, refetch } = useHistory();
  const forget = useForget();
  const [asking, setAsking] = useState(false);
  if (!data)
    return error ? (
      <LoadError error={error} pending={isFetching} onRetry={() => refetch()} />
    ) : (
      <div role="status" aria-label={t.posts.loading} className="pt-4">
        <RowsSkeleton />
      </div>
    );
  const { history } = data;
  if (!history.length)
    return (
      <p className="px-6 py-16 text-center text-muted">
        {t.search.recentEmpty}
      </p>
    );
  return (
    <>
      <div className="flex min-h-11 items-center justify-between px-4 pt-4 md:px-2">
        <h2 className="font-bold">{t.search.recent}</h2>
        <button
          type="button"
          onClick={() => setAsking(true)}
          className="min-h-8 text-sm font-semibold text-link"
        >
          {t.search.clearAll}
        </button>
      </div>
      <ul aria-label={t.search.recent}>
        {history.map((item) => (
          <li key={item.id} className="flex items-center pr-2 md:pr-0">
            <Item item={item} />
            <Button
              variant="ghost"
              size="icon"
              disabled={forget.isPending}
              aria-label={t.search.remove(nameOf(item))}
              onClick={() => forget.mutate(item.id)}
            >
              <X className="size-4" aria-hidden="true" />
            </Button>
          </li>
        ))}
      </ul>
      {asking && (
        <ConfirmDialog
          title={t.search.clearTitle}
          text={t.search.clearHint}
          action={t.search.clearAll}
          danger
          pending={forget.isPending}
          onClose={() => setAsking(false)}
          onConfirm={() =>
            forget.mutate(undefined, { onSettled: () => setAsking(false) })
          }
        />
      )}
    </>
  );
}

const nameOf = (item: HistoryItem) =>
  item.kind === "TAG"
    ? `#${item.tag}`
    : item.kind === "POST"
      ? item.post.username
      : item.account.username;

function Item({ item }: { item: HistoryItem }) {
  const t = useT();
  const remember = useRemember();
  if (item.kind === "TAG")
    return <TagRow row={item} onOpen={() => remember("TAG", item.tag)} />;
  const isPost = item.kind === "POST";
  const { href, target, title, hint } = isPost
    ? {
        href: `/p/${item.post.id}`,
        target: item.post.id,
        title: t.search.post(item.post.username),
        hint: item.post.caption,
      }
    : {
        href: `/${item.account.username}`,
        target: item.account.id,
        title: item.account.username,
        hint: item.account.displayName,
      };
  return (
    <SafeLink
      href={href}
      onClick={() => remember(item.kind, target)}
      className="flex min-h-15 min-w-0 flex-1 items-center gap-3 rounded-lg px-4 py-2 hover:bg-surface md:px-2"
    >
      {isPost && item.post.media?.mimeType.startsWith("image/") ? (
        <img
          src={item.post.media.url}
          alt=""
          className="size-11 shrink-0 rounded object-cover"
        />
      ) : (
        <Avatar
          name={isPost ? item.post.username : item.account.username}
          mediaId={isPost ? null : item.account.avatarMediaId}
        />
      )}
      <span className="min-w-0 text-sm">
        <span className="block truncate font-semibold">{title}</span>
        <span className="block truncate text-muted">{hint}</span>
      </span>
    </SafeLink>
  );
}
