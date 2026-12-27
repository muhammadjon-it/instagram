"use client";

import { cn } from "cn";
import { ShieldCheck } from "lucide-react";
import { notFound } from "next/navigation";
import { useState } from "react";
import { useMe } from "@/features/auth/session";
import { formatCount } from "@/features/profile/format";
import { dayAndMonth } from "@/shared/i18n/dates";
import { useLocale, useT } from "@/shared/i18n/LocaleProvider";
import { Skeleton } from "@/shared/ui/skeleton";
import { useStats } from "./api";
import { Journal } from "./Journal";
import { Reports } from "./Reports";
import { Users } from "./Users";

const TABS = ["reports", "users", "journal"] as const;
const VIEWS = { reports: Reports, users: Users, journal: Journal };

// Панели admin, суроға /admin (R-284). Ҳуқуқро сервер месанҷад, ин ҷо танҳо саҳифа пинҳон аст.
export function AdminPanel() {
  const t = useT();
  const { role } = useMe();
  const [tab, setTab] = useState<(typeof TABS)[number]>("reports");
  if (role !== "ADMIN") notFound();
  const View = VIEWS[tab];
  return (
    // Дар телефон маводи кушода ҷойи омор ва рӯйхатро мегирад.
    <div className="group/admin mx-auto w-full max-w-[1240px] px-4 pt-4 pb-10 md:px-8 md:pt-8">
      <header className="mb-5 flex flex-wrap items-center gap-x-6 gap-y-3">
        <h1 className="flex items-center gap-3 text-xl font-bold md:text-2xl">
          <span className="flex size-10 items-center justify-center rounded-xl bg-primary text-white">
            <ShieldCheck className="size-6" aria-hidden="true" />
          </span>
          {t.admin.title}
        </h1>
        <div
          role="group"
          aria-label={t.admin.sections}
          className="flex rounded-xl bg-surface p-1 max-md:w-full md:ml-auto"
        >
          {TABS.map((name) => (
            <button
              key={name}
              type="button"
              aria-pressed={tab === name}
              onClick={() => setTab(name)}
              className={cn(
                "h-10 min-w-0 flex-1 truncate rounded-lg px-3 text-sm font-semibold md:flex-none md:px-5",
                tab === name ? "bg-bg shadow-sm" : "text-muted hover:text-ink",
              )}
            >
              {t.admin.tabs[name]}
            </button>
          ))}
        </div>
      </header>
      <Numbers />
      <View />
    </div>
  );
}

function Numbers() {
  const t = useT();
  const { locale } = useLocale();
  const { data } = useStats();
  if (!data)
    return (
      <div
        role="status"
        aria-label={t.admin.loading}
        className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-5"
      >
        {[1, 2, 3, 4, 5].map((i) => (
          <Skeleton
            key={i}
            className="h-24 rounded-2xl max-lg:last:col-span-2"
          />
        ))}
      </div>
    );
  const count = (value: number) => formatCount(value, locale);
  const top = Math.max(1, ...data.days.map((day) => day.count));
  return (
    <section
      aria-label={t.admin.numbers}
      className="mb-5 grid grid-cols-2 gap-3 max-md:group-has-[[data-report]]/admin:hidden lg:grid-cols-5"
    >
      <Card label={t.admin.open} value={count(data.open)} strong />
      <Card label={t.admin.today} value={count(data.today)} />
      <Card label={t.admin.hiddenCount} value={count(data.hidden)} />
      <Card
        label={t.admin.users}
        value={count(data.users)}
        hint={data.banned ? t.admin.bannedCount(data.banned) : undefined}
      />
      <div className="col-span-2 flex flex-col rounded-2xl border border-line p-4 lg:col-span-1">
        <h2 className="text-sm text-muted">{t.admin.week}</h2>
        <ol className="mt-auto flex h-10 items-end gap-1.5 pt-2">
          {data.days.map(({ date, count: number }) => {
            // Нисфи рӯз: дар ягон минтақаи вақт сана ба рӯзи дигар намегузарад.
            const { day, month } = dayAndMonth(
              new Date(`${date}T12:00:00Z`),
              locale,
              "UTC",
            );
            const label = `${day} ${month}: ${number}`;
            return (
              <li
                key={date}
                title={label}
                className="flex h-full flex-1 items-end"
              >
                <span className="sr-only">{label}</span>
                <span
                  aria-hidden="true"
                  style={{ height: `${Math.max(6, (number / top) * 100)}%` }}
                  className={cn(
                    "w-full rounded-t",
                    number ? "bg-primary" : "bg-line",
                  )}
                />
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}

const Card = ({
  label,
  value,
  hint,
  strong,
}: {
  label: string;
  value: string;
  hint?: string;
  strong?: boolean;
}) => (
  <div
    className={cn(
      "flex min-w-0 flex-col justify-between rounded-2xl p-4",
      strong ? "bg-primary text-white" : "border border-line",
    )}
  >
    <h2 className={cn("text-sm", !strong && "text-muted")}>{label}</h2>
    <p className="mt-2 flex flex-wrap items-baseline gap-x-2">
      <span className="text-3xl font-bold">{value}</span>
      {hint && <span className="text-xs text-muted">{hint}</span>}
    </p>
  </div>
);
