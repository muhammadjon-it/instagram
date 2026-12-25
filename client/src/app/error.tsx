"use client";

import { useT } from "@/shared/i18n/LocaleProvider";
import { Button } from "@/shared/ui/button";

export default function ErrorPage({ retry }: { retry: () => void }) {
  const t = useT();
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-4 p-6 text-center">
      <p role="alert">{t.errors.apiUnavailable}</p>
      <Button size="profile" onClick={() => retry()}>
        {t.common.retry}
      </Button>
    </main>
  );
}
