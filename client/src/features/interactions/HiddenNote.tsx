"use client";

import { useT } from "@/shared/i18n/LocaleProvider";
import { Button } from "@/shared/ui/button";
import { useHidePost } from "./api";

export function HiddenNote({ id }: { id: string }) {
  const t = useT();
  const hide = useHidePost(id);
  return (
    <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-6 text-sm">
      <p role="status">{t.interactions.hidden}</p>
      <Button
        variant="secondary"
        pending={hide.isPending}
        onClick={() => hide.mutate(false)}
      >
        {t.interactions.undo}
      </Button>
    </div>
  );
}
