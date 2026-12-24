"use client";

import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { useT } from "@/shared/i18n/LocaleProvider";
import { Button } from "@/shared/ui/button";
import { showToast } from "@/shared/ui/toast";
import { FormError } from "./FormError";
import { formatTime, useCountdown } from "./useCountdown";

const inSeconds = (seconds: number) => Date.now() + seconds * 1000;

// «Рамзро дубора фиристодан» бо ҳисоби 60 сония.
export function ResendButton({
  seconds,
  send,
  onSent,
}: {
  seconds: number;
  send: () => Promise<{ resendInSeconds: number }>;
  onSent?: () => void;
}) {
  const t = useT();
  const [until, setUntil] = useState(() => inSeconds(seconds));
  const left = useCountdown(until);
  const resend = useMutation({
    mutationFn: send,
    onSuccess(data) {
      setUntil(inSeconds(data.resendInSeconds));
      showToast(t.auth.code.resent);
      onSent?.();
    },
    onError(error) {
      if (error.retryAfterSeconds) setUntil(inSeconds(error.retryAfterSeconds));
    },
  });
  return (
    <>
      <FormError
        error={resend.error}
        pending={resend.isPending}
        onRetry={() => resend.mutate()}
      />
      <Button
        variant="ghost"
        size="auth"
        className="tabular-nums"
        pending={resend.isPending}
        disabled={left > 0}
        onClick={() => resend.mutate()}
      >
        {left > 0 ? t.auth.code.resendIn(formatTime(left)) : t.auth.code.resend}
      </Button>
    </>
  );
}
