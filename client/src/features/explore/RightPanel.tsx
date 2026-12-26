"use client";

import { useState } from "react";
import { useMe } from "@/features/auth/session";
import { SwitchDialog } from "@/features/settings/SwitchDialog";
import { useT } from "@/shared/i18n/LocaleProvider";
import { Avatar } from "@/shared/ui/Avatar";
import { SafeLink } from "@/shared/ui/SafeLink";
import { InfoLinks } from "./InfoPage";
import { SeeAll, SuggestionList } from "./Suggestions";

const SHOWN = 5;

// Панели рости Home дар экрани васеъ (R-049).
export function RightPanel() {
  const t = useT();
  const me = useMe();
  const [switching, setSwitching] = useState(false);
  return (
    <aside
      aria-label={t.shell.profile}
      className="hidden w-[319px] shrink-0 pt-9 desktop:block"
    >
      <div className="flex items-center gap-3">
        <SafeLink
          href={`/${me.username}`}
          className="flex min-w-0 flex-1 items-center gap-3 rounded-xl"
        >
          <Avatar name={me.username} mediaId={me.avatarMediaId} />
          <span className="min-w-0 text-sm">
            <span className="block truncate font-semibold">{me.username}</span>
            <span className="block truncate text-muted">{me.displayName}</span>
          </span>
        </SafeLink>
        <button
          type="button"
          onClick={() => setSwitching(true)}
          className="min-h-11 shrink-0 text-xs font-semibold text-link"
        >
          {t.explore.switch}
        </button>
      </div>
      <section aria-label={t.explore.suggested} className="pt-4">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-muted">
            {t.explore.suggested}
          </h2>
          <SeeAll />
        </div>
        <SuggestionList size={SHOWN} />
      </section>
      <InfoLinks className="pt-4" />
      {switching && <SwitchDialog onClose={() => setSwitching(false)} />}
    </aside>
  );
}
