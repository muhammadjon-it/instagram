"use client";

import Link from "next/link";
import { useT } from "@/shared/i18n/LocaleProvider";
import { Button } from "./button";

export function NotReady({ backTo }: { backTo: string }) {
  const t = useT();
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-6 p-6 text-center">
      <h1 className="text-xl font-semibold">{t.common.notReady}</h1>
      <Button asChild variant="secondary" size="profile">
        <Link href={backTo}>{t.common.back}</Link>
      </Button>
    </main>
  );
}
