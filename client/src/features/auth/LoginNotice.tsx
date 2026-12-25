"use client";

import { useEffect, useState } from "react";
import { formatDate } from "@/shared/i18n/dates";
import { useLocale, useT } from "@/shared/i18n/LocaleProvider";
import { takeNotice, type Notice } from "./notice";

let taken: Notice | null = null;

// Натиҷаи амали пешина: парол нав шуд, ҳисоб хомӯш ё ба ҳазф гузошта шуд.
export function LoginNotice() {
  const t = useT();
  const { locale } = useLocale();
  const [notice, setNotice] = useState<Notice | null>(null);
  useEffect(() => {
    // React дар таҳия effect-ро ду бор иҷро мекунад, пас натиҷаро нигоҳ медорем.
    taken = takeNotice() ?? taken;
    setNotice(taken);
    return () => {
      setTimeout(() => (taken = null));
    };
  }, []);
  return (
    <div role="status">
      {notice && (
        <p className="mb-6 rounded-xl bg-surface px-4 py-3 text-sm">
          {notice.kind === "deleted"
            ? t.auth.notice.deleted(
                formatDate(new Date(notice.deleteAt), locale),
              )
            : t.auth.notice[notice.kind]}
        </p>
      )}
    </div>
  );
}
