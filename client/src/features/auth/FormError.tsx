"use client";

import type { ApiError } from "@/shared/api/client";
import { errorText } from "@/shared/i18n/errorText";
import { useT } from "@/shared/i18n/LocaleProvider";
import { Button } from "@/shared/ui/button";

// Хатои умумии форма. Барои қатъи алоқа ва хатои сервер тугмаи такрор ҳаст.
export function FormError({
  error,
  pending,
  onRetry,
}: {
  error: ApiError | null;
  pending: boolean;
  onRetry: () => void;
}) {
  const t = useT();
  if (!error) return null;
  return (
    <div className="flex items-center justify-between gap-3 px-1 text-sm text-danger-ink">
      <p role="alert">{errorText(t, error)}</p>
      {(error.status === 0 || error.status >= 500) && (
        <Button variant="secondary" pending={pending} onClick={onRetry}>
          {t.common.retry}
        </Button>
      )}
    </div>
  );
}
