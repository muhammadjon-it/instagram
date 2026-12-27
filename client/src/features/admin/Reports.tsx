"use client";

import { cn } from "cn";
import {
  CheckCheck,
  Clapperboard,
  Image as ImageIcon,
  MessageCircle,
  MousePointerClick,
  Send,
} from "lucide-react";
import { useState } from "react";
import { useMe } from "@/features/auth/session";
import { RowsSkeleton } from "@/features/interactions/RowsSkeleton";
import { LoadError } from "@/features/profile/LoadError";
import { LoadMore } from "@/features/profile/LoadMore";
import { Empty } from "@/features/profile/ProfileTabs";
import { formatAgo } from "@/shared/i18n/dates";
import { useLocale, useT } from "@/shared/i18n/LocaleProvider";
import { Select } from "@/shared/ui/select";
import {
  keyOf,
  REASONS,
  TYPES,
  useReports,
  type Filters,
  type Reason,
  type ReportRow,
  type Status,
} from "./api";
import { ReportView } from "./ReportView";

const ICONS = {
  POST: ImageIcon,
  REEL: Clapperboard,
  COMMENT: MessageCircle,
  MESSAGE: Send,
};
const STATUSES: Status[] = ["open", "resolved"];

export function useReasonText() {
  const t = useT();
  return (reasons: Partial<Record<Reason, number>>) =>
    REASONS.filter((reason) => reasons[reason])
      .sort((a, b) => reasons[b]! - reasons[a]!)
      .map((reason) => `${t.interactions.reasons[reason]} ${reasons[reason]}`)
      .join(" · ");
}

// Дар компютер рӯйхат ва мавод паҳлӯи ҳам, дар телефон мавод ба ҷои рӯйхат кушода мешавад.
export function Reports() {
  const t = useT();
  const [filters, setFilters] = useState<Filters>({
    status: "open",
    type: "",
    reason: "",
  });
  const [chosen, setChosen] = useState<string | null>(null);
  const query = useReports(filters);
  const rows = query.data?.pages.flatMap((page) => page.reports) ?? [];
  // Баъди қарор шикояти навбатӣ худаш кушода мешавад (043-AC16).
  const next = () => {
    const index = rows.findIndex((row) => keyOf(row) === chosen);
    const row = rows[index + 1] ?? rows[index - 1];
    setChosen(row ? keyOf(row) : null);
  };
  const change = (part: Partial<Filters>) => {
    setFilters({ ...filters, ...part });
    setChosen(null);
  };
  return (
    <div className="rounded-2xl border border-line md:grid md:overflow-hidden md:h-[max(520px,calc(100dvh-290px))] md:grid-cols-[minmax(300px,380px)_1fr]">
      <div
        className={cn(
          "flex min-h-0 flex-col md:border-r md:border-line",
          chosen && "max-md:hidden",
        )}
      >
        <div
          role="group"
          aria-label={t.admin.filters}
          className="grid grid-cols-2 gap-2 border-b border-line p-3"
        >
          {STATUSES.map((status) => (
            <button
              key={status}
              type="button"
              aria-pressed={filters.status === status}
              onClick={() => change({ status })}
              className={cn(
                "h-9 rounded-full text-sm font-semibold",
                filters.status === status
                  ? "bg-ink text-bg"
                  : "bg-secondary hover:bg-line",
              )}
            >
              {t.admin.status[status]}
            </button>
          ))}
          <Select
            aria-label={t.admin.type}
            value={filters.type}
            onChange={(event) => change({ type: event.target.value })}
            className="h-10 text-sm"
          >
            <option value="">{t.admin.allTypes}</option>
            {TYPES.map((type) => (
              <option key={type} value={type}>
                {t.admin.types[type]}
              </option>
            ))}
          </Select>
          <Select
            aria-label={t.admin.reason}
            value={filters.reason}
            onChange={(event) => change({ reason: event.target.value })}
            className="h-10 text-sm"
          >
            <option value="">{t.admin.allReasons}</option>
            {REASONS.map((reason) => (
              <option key={reason} value={reason}>
                {t.interactions.reasons[reason]}
              </option>
            ))}
          </Select>
        </div>
        <div className="min-h-0 flex-1 md:overflow-y-auto">
          {!query.data ? (
            query.error ? (
              <LoadError
                error={query.error}
                pending={query.isFetching}
                onRetry={() => query.refetch()}
              />
            ) : (
              <div role="status" aria-label={t.admin.loading} className="pt-2">
                <RowsSkeleton />
              </div>
            )
          ) : rows.length ? (
            <ul aria-label={t.admin.tabs.reports}>
              {rows.map((row) => (
                <li key={keyOf(row)}>
                  <Row
                    row={row}
                    active={keyOf(row) === chosen}
                    onOpen={() => {
                      setChosen(keyOf(row));
                      // Дар телефон мавод аз аввалаш намоён шавад.
                      if (window.innerWidth < 768) window.scrollTo(0, 0);
                    }}
                  />
                </li>
              ))}
            </ul>
          ) : filters.status === "open" && !filters.type && !filters.reason ? (
            <Empty icon={CheckCheck} title={t.admin.empty}>
              {t.admin.emptyHint}
            </Empty>
          ) : (
            <p className="px-6 py-16 text-center text-muted">
              {t.admin.nothing}
            </p>
          )}
          <LoadMore query={query} />
        </div>
      </div>
      <div
        className={cn("min-h-0 md:overflow-y-auto", !chosen && "max-md:hidden")}
      >
        {chosen ? (
          <ReportView
            key={chosen}
            target={chosen}
            onBack={() => setChosen(null)}
            onDone={next}
          />
        ) : (
          <div className="flex h-full flex-col items-center justify-center gap-3 p-6 text-center text-muted">
            <MousePointerClick
              className="size-10"
              strokeWidth={1.5}
              aria-hidden="true"
            />
            <p>{t.admin.choose}</p>
          </div>
        )}
      </div>
    </div>
  );
}

function Row({
  row,
  active,
  onOpen,
}: {
  row: ReportRow;
  active: boolean;
  onOpen: () => void;
}) {
  const t = useT();
  const { locale } = useLocale();
  const { timeZone } = useMe();
  const reasonText = useReasonText();
  const Icon = ICONS[row.type];
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onOpen}
      className={cn(
        "flex w-full items-center gap-3 border-b border-line px-3 py-3 text-left focus-visible:-outline-offset-2",
        active ? "bg-primary/10" : "hover:bg-surface",
      )}
    >
      <span className="relative flex size-14 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-secondary">
        <Icon className="size-6 text-muted" aria-hidden="true" />
        {row.media && <Cover file={row.media} />}
      </span>
      <span className="min-w-0 flex-1 text-sm">
        <span className="flex items-baseline gap-1.5">
          <span className="truncate font-semibold">
            {row.author?.username ?? t.admin.unknown}
          </span>
          <span className="shrink-0 text-xs text-muted">
            {t.admin.types[row.type]} ·{" "}
            {formatAgo(new Date(row.lastAt), locale, undefined, timeZone)}
          </span>
        </span>
        <span className="block truncate">{row.text || t.admin.noText}</span>
        <span className="block truncate text-xs text-danger-ink">
          {reasonText(row.reasons)}
        </span>
      </span>
      <span className="flex h-7 min-w-7 shrink-0 items-center justify-center rounded-full bg-[#c7253a] px-2 text-sm font-bold text-white">
        <span className="sr-only">{t.admin.reportCount(row.count)}</span>
        <span aria-hidden="true">{row.count}</span>
      </span>
    </button>
  );
}

function Cover({ file }: { file: NonNullable<ReportRow["media"]> }) {
  const style = "absolute inset-0 size-full object-cover";
  if (file.mimeType.startsWith("audio/")) return null;
  if (file.mimeType.startsWith("video/") && !file.poster)
    return (
      <video
        src={`${file.url}#t=0.1`}
        muted
        playsInline
        preload="metadata"
        className={style}
      />
    );
  return (
    <img
      src={file.poster ?? file.url}
      alt=""
      loading="lazy"
      className={style}
      onError={(event) => (event.currentTarget.hidden = true)}
    />
  );
}
