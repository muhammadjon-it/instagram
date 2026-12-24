"use client";

import { useMe } from "@/features/auth/session";
import { useT } from "@/shared/i18n/LocaleProvider";

// Лентаро 004 месозад.
export function Home() {
  const t = useT();
  const me = useMe();
  return (
    <div className="flex min-h-[80dvh] flex-col items-center justify-center gap-1 p-6 text-center">
      <h1 className="text-xl font-semibold break-words">
        {me.displayName ?? me.username}
      </h1>
      <p className="text-muted">@{me.username}</p>
      <p className="mt-6">{t.shell.empty}</p>
    </div>
  );
}
