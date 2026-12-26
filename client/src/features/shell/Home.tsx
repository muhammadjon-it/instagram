"use client";

import { useMe } from "@/features/auth/session";
import { SeeAll, SuggestionList } from "@/features/explore/Suggestions";
import type { Variant } from "@/features/posts/api";
import { openCreate } from "@/features/posts/create/createStore";
import { useT } from "@/shared/i18n/LocaleProvider";
import { Button } from "@/shared/ui/button";
import { SafeLink } from "@/shared/ui/SafeLink";

const SHOWN = 5;

// Лентаи холӣ: ҷустуҷӯ, ҳисобҳои тавсияшуда ва пости аввал (012-AC8). Favorites: интихоби ҳисобҳо.
export function Home({
  variant,
  onChoose,
}: {
  variant: Variant;
  onChoose: () => void;
}) {
  const t = useT();
  const me = useMe();
  if (variant === "favorites")
    return (
      <div className="flex min-h-[50dvh] flex-col items-center justify-center gap-4 p-6 text-center">
        <p className="text-muted">{t.explore.favorites.feedEmpty}</p>
        <Button size="profile" onClick={onChoose}>
          {t.explore.favorites.choose}
        </Button>
      </div>
    );
  return (
    <div className="flex flex-col items-center gap-1 px-6 py-10 text-center">
      <h2 className="text-xl font-semibold break-words">
        {me.displayName ?? me.username}
      </h2>
      <p className="text-muted">@{me.username}</p>
      <p className="mt-6">{t.shell.empty}</p>
      <p className="text-sm text-muted">{t.explore.welcome}</p>
      <div className="mt-4 flex flex-wrap justify-center gap-2">
        <Button size="profile" onClick={() => openCreate(me.id)}>
          {t.posts.makeFirst}
        </Button>
        <Button asChild size="profile" variant="secondary">
          <SafeLink href="/explore">{t.explore.findPeople}</SafeLink>
        </Button>
      </div>
      <section aria-label={t.explore.suggested} className="mt-8 w-full">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-muted">
            {t.explore.suggested}
          </h3>
          <SeeAll />
        </div>
        <SuggestionList size={SHOWN} />
      </section>
    </div>
  );
}
