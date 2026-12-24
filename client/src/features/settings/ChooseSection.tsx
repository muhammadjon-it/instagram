"use client";

import { useT } from "@/shared/i18n/LocaleProvider";

// Танҳо дар компютер: дар телефон ин ҷо рӯйхати бахшҳост.
export function ChooseSection() {
  const t = useT();
  return <p className="py-24 text-center text-muted">{t.settings.choose}</p>;
}
