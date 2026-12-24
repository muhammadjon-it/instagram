"use client";

import { SafeLink } from "./SafeLink";
import { useT } from "@/shared/i18n/LocaleProvider";
import { Button } from "./button";

export function NotReady({ backTo }: { backTo: string }) {
  const t = useT();
  return (
    <div className="flex min-h-[80dvh] flex-col items-center justify-center gap-6 p-6 text-center">
      <h1 className="text-xl font-semibold">{t.common.notReady}</h1>
      <Button asChild variant="secondary" size="profile">
        <SafeLink href={backTo}>{t.common.back}</SafeLink>
      </Button>
    </div>
  );
}
