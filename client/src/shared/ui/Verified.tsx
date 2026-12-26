"use client";

import { BadgeCheck } from "lucide-react";
import { useT } from "@/shared/i18n/LocaleProvider";

// Нишонаи тасдиқ: танҳо даста онро дар база мегузорад (017-AC18).
export function Verified({ on }: { on?: boolean }) {
  const t = useT();
  if (!on) return null;
  return (
    <BadgeCheck
      role="img"
      aria-label={t.extras.verified}
      className="size-4 shrink-0 fill-primary text-white"
    />
  );
}
