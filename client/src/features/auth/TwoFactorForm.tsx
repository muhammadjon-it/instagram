"use client";

import { useState, type FormEvent } from "react";
import type { ApiError } from "@/shared/api/client";
import { useT } from "@/shared/i18n/LocaleProvider";
import { Button } from "@/shared/ui/button";
import { CodeField } from "./CodeField";
import { FormError } from "./FormError";
import { ResendButton } from "./ResendButton";
import {
  resendTwoFactor,
  useTwoFactor,
  type RestoreStep,
  type TwoFactorStep,
} from "./session";

// Қадами дуюми вуруд: рамзи Email ё Authenticator, ё рамзи эҳтиётӣ (R-020, R-029).
export function TwoFactorForm({
  step,
  onRestore,
  onBack,
}: {
  step: TwoFactorStep;
  onRestore: (step: RestoreStep) => void;
  onBack: (error?: ApiError) => void;
}) {
  const t = useT();
  const text = t.auth.twoFactor;
  const enter = useTwoFactor();
  const [backup, setBackup] = useState(false);
  const [code, setCode] = useState("");
  const length = backup ? 8 : 6;
  const busy = enter.isPending || enter.isSuccess;

  function submit(event?: FormEvent) {
    event?.preventDefault();
    if (code.length !== length || busy) return;
    enter.mutate(backup ? { backupCode: code } : { code }, {
      onSuccess: (result) => {
        if ("next" in result && result.next === "RESTORE") onRestore(result);
      },
      onError(error) {
        // Вақт гузашт ё 5 хато: парол аз нав лозим аст.
        if (
          error.code === "TICKET_EXPIRED" ||
          error.code === "TOO_MANY_ATTEMPTS"
        )
          onBack(error);
      },
    });
  }

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-3">
      <h1 className="text-xl font-semibold">{text.title}</h1>
      <p className="mb-3 break-words text-muted">
        {backup
          ? text.backupHint
          : step.method === "EMAIL"
            ? t.auth.code.sent(step.emailHint)
            : text.appHint}
      </p>
      <CodeField
        key={String(backup)}
        label={backup ? text.backupLabel : t.auth.code.label}
        length={length}
        autoComplete={backup ? "off" : "one-time-code"}
        value={code}
        onChange={setCode}
      />
      <FormError error={enter.error} pending={busy} onRetry={() => submit()} />
      <Button
        type="submit"
        size="auth"
        className="mt-1"
        pending={busy}
        disabled={code.length !== length}
      >
        {t.auth.login.submit}
      </Button>
      {!backup && step.method === "EMAIL" && (
        <ResendButton
          seconds={step.resendInSeconds}
          send={resendTwoFactor}
          onSent={() => setCode("")}
        />
      )}
      <Button
        variant="ghost"
        size="auth"
        onClick={() => {
          setBackup(!backup);
          setCode("");
          enter.reset();
        }}
      >
        {backup ? text.useCode : text.useBackup}
      </Button>
      <Button variant="outline" size="auth" onClick={() => onBack()}>
        {t.auth.code.back}
      </Button>
    </form>
  );
}
