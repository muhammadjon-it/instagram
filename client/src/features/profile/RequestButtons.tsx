"use client";

import { useT } from "@/shared/i18n/LocaleProvider";
import { Button } from "@/shared/ui/button";
import { useDecideRequest } from "./useProfile";

// Қабул ё рад кардани дархости обуна. id: шахсе, ки онро фиристодааст.
export function RequestButtons({ id }: { id: string }) {
  const t = useT();
  const decide = useDecideRequest();
  return (
    <div className="flex shrink-0 flex-wrap justify-end gap-2">
      <Button
        pending={decide.isPending && decide.variables.accepted}
        disabled={decide.isPending}
        onClick={() => decide.mutate({ id, accepted: true })}
      >
        {t.profile.confirm}
      </Button>
      <Button
        variant="secondary"
        pending={decide.isPending && !decide.variables.accepted}
        disabled={decide.isPending}
        onClick={() => decide.mutate({ id, accepted: false })}
      >
        {t.profile.reject}
      </Button>
    </div>
  );
}
