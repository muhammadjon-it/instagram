"use client";

import {
  Ban,
  Check,
  EyeOff,
  LockOpen,
  RotateCcw,
  ScrollText,
} from "lucide-react";
import { useMe } from "@/features/auth/session";
import { RowsSkeleton } from "@/features/interactions/RowsSkeleton";
import { LoadError } from "@/features/profile/LoadError";
import { LoadMore } from "@/features/profile/LoadMore";
import { Empty } from "@/features/profile/ProfileTabs";
import { formatDateTime } from "@/shared/i18n/dates";
import { useLocale, useT } from "@/shared/i18n/LocaleProvider";
import { useActions } from "./api";

const ICONS = {
  DISMISS: Check,
  HIDE: EyeOff,
  RESTORE: RotateCcw,
  BAN: Ban,
  UNBAN: LockOpen,
};

// Ҳамаи қарорҳо, аз нав ба кӯҳна. Аз ин ҷо чизе нест карда намешавад (043-AC13).
export function Journal() {
  const t = useT();
  const { locale } = useLocale();
  const { timeZone } = useMe();
  const query = useActions();
  const rows = query.data?.pages.flatMap((page) => page.actions);
  return (
    <section
      aria-label={t.admin.tabs.journal}
      className="rounded-2xl border border-line"
    >
      {!rows ? (
        query.error ? (
          <LoadError
            error={query.error}
            pending={query.isFetching}
            onRetry={() => query.refetch()}
          />
        ) : (
          <RowsSkeleton />
        )
      ) : rows.length ? (
        <ol>
          {rows.map((row) => {
            const Icon = ICONS[row.kind];
            return (
              <li
                key={row.id}
                className="flex items-center gap-3 border-b border-line px-4 py-3 text-sm last:border-0"
              >
                <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-secondary">
                  <Icon className="size-5" aria-hidden="true" />
                </span>
                <span className="min-w-0 flex-1 break-words">
                  <b>{row.adminName}</b> {t.admin.actions[row.kind]}:{" "}
                  <b>{row.accountName || t.admin.unknown}</b>
                  {row.reason && ` · ${t.interactions.reasons[row.reason]}`}
                  <time
                    dateTime={row.createdAt}
                    className="block text-xs text-muted"
                  >
                    {formatDateTime(new Date(row.createdAt), locale, timeZone)}
                  </time>
                </span>
              </li>
            );
          })}
        </ol>
      ) : (
        <Empty icon={ScrollText} title={t.admin.journalEmpty} />
      )}
      <LoadMore query={query} />
    </section>
  );
}
