"use client";

import { formatDate } from "@/shared/i18n/dates";
import { useLocale, useT } from "@/shared/i18n/LocaleProvider";
import { Button } from "@/shared/ui/button";
import type { ApiError } from "@/shared/api/client";
import { FormError } from "./FormError";
import { useRestore, type RestoreStep } from "./session";

// Ҳисоби дар интизори ҳазф: танҳо тугмаи ошкор онро бармегардонад (R-125).
export function RestoreForm({
  step,
  onBack,
}: {
  step: RestoreStep;
  onBack: (error?: ApiError) => void;
}) {
  const t = useT();
  const { locale } = useLocale();
  const restore = useRestore();
  const run = () =>
    restore.mutate(undefined, {
      onError: (error) => error.code === "TICKET_EXPIRED" && onBack(error),
    });
  return (
    <div className="flex flex-col gap-3">
      <h1 className="text-xl font-semibold">{t.auth.restore.title}</h1>
      <p className="mb-3 text-muted">
        {t.auth.restore.text(formatDate(new Date(step.deleteAt), locale))}
      </p>
      <FormError
        error={restore.error}
        pending={restore.isPending}
        onRetry={run}
      />
      <Button
        size="auth"
        pending={restore.isPending || restore.isSuccess}
        onClick={run}
      >
        {t.auth.restore.submit}
      </Button>
      <Button variant="outline" size="auth" onClick={() => onBack()}>
        {t.auth.code.back}
      </Button>
    </div>
  );
}
