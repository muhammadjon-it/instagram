"use client";

import { WifiOff } from "lucide-react";
import { useT } from "@/shared/i18n/LocaleProvider";
import { useOnline } from "@/shared/useOnline";

export function OfflineBar() {
  const t = useT();
  const online = useOnline();
  return (
    <div role="status" className="fixed inset-x-0 top-0 z-60">
      {!online && (
        <p className="flex items-center justify-center gap-2 bg-ink px-4 py-2 text-sm font-medium text-bg">
          <WifiOff className="size-4 shrink-0" aria-hidden="true" />
          {t.shell.offline}
        </p>
      )}
    </div>
  );
}
