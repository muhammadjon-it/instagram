"use client";

import type { ApiError } from "@/shared/api/client";
import { errorText } from "@/shared/i18n/errorText";
import { useT } from "@/shared/i18n/LocaleProvider";
import { Button } from "@/shared/ui/button";

// Хатои боркунӣ: сабаб ва тугмаи такрор. Ҳеҷ гоҳ ба ҷойи он «холӣ» навишта намешавад.
export function LoadError({
  error,
  pending,
  onRetry,
}: {
  error: ApiError;
  pending: boolean;
  onRetry: () => void;
}) {
  const t = useT();
  return (
    <div className="flex flex-col items-center gap-4 px-6 py-16 text-center">
      <p role="alert">{errorText(t, error)}</p>
      <Button
        variant="secondary"
        size="profile"
        pending={pending}
        onClick={onRetry}
      >
        {t.common.retry}
      </Button>
    </div>
  );
}
