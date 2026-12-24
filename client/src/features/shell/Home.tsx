"use client";

import { useMe } from "@/features/auth/session";
import { openCreate } from "@/features/posts/create/createStore";
import { useT } from "@/shared/i18n/LocaleProvider";
import { Button } from "@/shared/ui/button";

// Лентаи холӣ.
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
      <Button size="profile" className="mt-4" onClick={() => openCreate(me.id)}>
        {t.posts.makeFirst}
      </Button>
    </div>
  );
}
