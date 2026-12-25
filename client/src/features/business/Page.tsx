"use client";

import { ArrowLeft } from "lucide-react";
import type { ReactNode } from "react";
import { useMe } from "@/features/auth/session";
import { useT } from "@/shared/i18n/LocaleProvider";
import { Button, buttonVariants } from "@/shared/ui/button";
import { SafeLink } from "@/shared/ui/SafeLink";
import { StatsSkeleton } from "./Stats";

// Қолаби панел ва омори як мавод.
export function InsightsPage({
  title,
  back,
  children,
}: {
  title: string;
  back: string;
  children: ReactNode;
}) {
  const t = useT();
  return (
    <div className="mx-auto w-full max-w-[680px] px-4 pt-4 pb-10 md:pt-9">
      <div className="mb-5 flex min-h-11 items-center gap-1">
        <SafeLink
          href={back}
          aria-label={t.common.back}
          className={`${buttonVariants({ variant: "ghost", size: "icon" })} -ml-3`}
        >
          <ArrowLeft aria-hidden="true" />
        </SafeLink>
        <h1 className="text-xl font-bold">{title}</h1>
      </div>
      {children}
    </div>
  );
}

// Ҳисоби Personal омор надорад (011-AC6, AC24).
export function BusinessOnly({ children }: { children: ReactNode }) {
  const t = useT();
  if (useMe().accountType === "BUSINESS") return children;
  return (
    <div className="flex min-h-[70dvh] flex-col items-center justify-center gap-3 p-6 text-center">
      <h1 className="text-xl font-semibold">{t.business.onlyBusiness}</h1>
      <p className="max-w-sm text-muted">{t.business.personalHint}</p>
      <Button asChild variant="secondary" size="profile" className="mt-4">
        <SafeLink href="/settings/business">{t.business.toSettings}</SafeLink>
      </Button>
    </div>
  );
}

export function InsightsSkeleton() {
  const t = useT();
  return (
    <div
      role="status"
      aria-label={t.business.loading}
      className="mx-auto w-full max-w-[680px] px-4 pt-19 pb-10 md:pt-24"
    >
      <StatsSkeleton />
    </div>
  );
}
