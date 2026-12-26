"use client";

import { useState, type FormEvent } from "react";
import type { ApiError } from "@/shared/api/client";
import { useT } from "@/shared/i18n/LocaleProvider";
import { Button } from "@/shared/ui/button";
import { showToast } from "@/shared/ui/toast";
import { CodeField } from "./CodeField";
import { FormError } from "./FormError";
import { useResendCode, useVerifyCode, type CodeSent } from "./session";
import { formatTime, useCountdown } from "./useCountdown";

const inSeconds = (seconds: number) => Date.now() + seconds * 1000;

export function CodeForm({
  sent,
  add,
  toEmail,
  onBack,
}: {
  sent: CodeSent;
  add: boolean;
  // SMS наомад: ба ҷои рақам почта навиштан.
  toEmail: () => void;
  onBack: (errors?: ApiError["fieldErrors"]) => void;
}) {
  const t = useT();
  const verify = useVerifyCode(add);
  const resend = useResendCode();
  const [code, setCode] = useState("");
  const [resendAt, setResendAt] = useState(() =>
    inSeconds(sent.resendInSeconds),
  );
  const secondsLeft = useCountdown(resendAt);
  const length = sent.phone ? 4 : 6;
  const busy = verify.isPending || verify.isSuccess;

  function submit(event?: FormEvent) {
    event?.preventDefault();
    if (code.length !== length || busy) return;
    resend.reset();
    verify.mutate(code, {
      // Ном ё почта баъди фиристодани рамз банд шуд: ба форма бармегардем.
      onError: (error) => error.fieldErrors && onBack(error.fieldErrors),
    });
  }
  function sendAgain() {
    verify.reset();
    resend.mutate(undefined, {
      onSuccess(data) {
        setCode("");
        setResendAt(inSeconds(data.resendInSeconds));
        showToast(t.auth.code.resent);
      },
      onError(error) {
        if (error.retryAfterSeconds)
          setResendAt(inSeconds(error.retryAfterSeconds));
      },
    });
  }

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-3">
      <h1 className="text-xl font-semibold">{t.auth.code.title}</h1>
      <p className="mb-3 break-words text-muted">
        {sent.phone !== undefined
          ? t.auth.code.sentSms(sent.phone)
          : t.auth.code.sent(sent.email)}
      </p>
      <CodeField
        label={t.auth.code.label}
        length={length}
        value={code}
        onChange={setCode}
      />
      <FormError error={verify.error} pending={busy} onRetry={() => submit()} />
      <FormError
        error={resend.error}
        pending={resend.isPending}
        onRetry={sendAgain}
      />
      <Button
        type="submit"
        size="auth"
        className="mt-1"
        pending={busy}
        disabled={code.length !== length}
      >
        {t.auth.code.submit}
      </Button>
      <Button
        variant="ghost"
        size="auth"
        className="tabular-nums"
        pending={resend.isPending}
        disabled={secondsLeft > 0}
        onClick={sendAgain}
      >
        {secondsLeft > 0
          ? t.auth.code.resendIn(formatTime(secondsLeft))
          : t.auth.code.resend}
      </Button>
      {sent.phone && (
        <Button variant="ghost" size="auth" onClick={toEmail}>
          {t.auth.code.toEmail}
        </Button>
      )}
      <Button variant="outline" size="auth" onClick={() => onBack()}>
        {t.auth.code.back}
      </Button>
    </form>
  );
}
