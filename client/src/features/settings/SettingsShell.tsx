"use client";

import { cn } from "cn";
import { ArrowLeft, Search } from "lucide-react";
import { usePathname } from "next/navigation";
import { useState, type ReactNode } from "react";
import { useT } from "@/shared/i18n/LocaleProvider";
import { buttonVariants } from "@/shared/ui/button";
import { Input } from "@/shared/ui/input";
import { SafeLink } from "@/shared/ui/SafeLink";
import { findSections, sectionPath, sections } from "./sections";

// Компютер: рӯйхат дар чап бо скролли худ, мундариҷа 610px дар рост. Телефон: рӯйхат ё саҳифаи бахш.
export function SettingsShell({ children }: { children: ReactNode }) {
  const t = useT();
  const pathname = usePathname();
  const current = sections.find(({ id }) => sectionPath(id) === pathname)?.id;
  const [search, setSearch] = useState("");
  const found = findSections(t, search);
  return (
    <div className="flex min-h-dvh max-md:min-h-0">
      <div
        className={cn(
          "w-full shrink-0 px-4 py-6 md:sticky md:top-0 md:h-dvh md:w-80 md:overflow-y-auto md:border-r md:border-line",
          current && "max-md:hidden",
        )}
      >
        <h1 className="mb-4 px-2 text-xl font-bold">{t.settings.title}</h1>
        <div className="relative mb-3">
          <Search
            className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted"
            aria-hidden="true"
          />
          <Input
            type="search"
            aria-label={t.settings.search}
            placeholder={t.settings.search}
            maxLength={100}
            className="border-transparent bg-surface pl-10"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </div>
        <nav aria-label={t.settings.title}>
          <ul>
            {found.map(({ id, icon: Icon }) => (
              <li key={id}>
                <SafeLink
                  href={sectionPath(id)}
                  aria-current={id === current ? "page" : undefined}
                  className={cn(
                    "flex min-h-14 items-center gap-3 rounded-xl px-3 py-2 hover:bg-surface",
                    id === current && "bg-surface",
                  )}
                >
                  <Icon className="size-6 shrink-0" aria-hidden="true" />
                  <span className="min-w-0 text-sm">
                    <span className="block font-semibold">
                      {t.settings.sections[id].title}
                    </span>
                    <span className="block text-xs text-ink/75">
                      {t.settings.sections[id].hint}
                    </span>
                  </span>
                </SafeLink>
              </li>
            ))}
          </ul>
        </nav>
        <p role="status" className="px-3 text-sm text-muted">
          {found.length === 0 && t.settings.searchEmpty}
        </p>
      </div>
      <div
        className={cn(
          "min-w-0 flex-1 px-4 py-6 md:px-8",
          !current && "max-md:hidden",
        )}
      >
        <div className="mx-auto max-w-[610px]">
          {current && (
            <div className="mb-5 flex min-h-11 items-center gap-1">
              <SafeLink
                href="/settings"
                aria-label={t.common.back}
                className={cn(
                  buttonVariants({ variant: "ghost", size: "icon" }),
                  "-ml-3 md:hidden",
                )}
              >
                <ArrowLeft aria-hidden="true" />
              </SafeLink>
              <h2 className="text-xl font-bold">
                {t.settings.sections[current].title}
              </h2>
            </div>
          )}
          {children}
        </div>
      </div>
    </div>
  );
}
