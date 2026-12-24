"use client";

import { useMutation } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { useBlock, Wait } from "@/features/auth/Block";
import { FormError } from "@/features/auth/FormError";
import { PasswordField } from "@/features/auth/PasswordField";
import type { ApiError } from "@/shared/api/client";
import { errorText } from "@/shared/i18n/errorText";
import { useT } from "@/shared/i18n/LocaleProvider";
import { Button } from "@/shared/ui/button";
import { DANGER } from "@/features/profile/ConfirmDialog";

// Ҳар амали муҳим паролро мепурсад (R-028, R-029, R-125).
export function PasswordForm<T>({
  action,
  danger = false,
  run,
  onDone,
  onCancel,
}: {
  action: string;
  danger?: boolean;
  run: (password: string) => Promise<T>;
  onDone: (result: T) => void;
  onCancel?: () => void;
}) {
  const t = useT();
  const [password, setPassword] = useState("");
  const block = useBlock();
  const send = useMutation<T, ApiError>({
    mutationFn: () => run(password),
    onSuccess: onDone,
    onError: block.onError,
  });
  const wrong = send.error?.code === "PASSWORD_WRONG";
  function submit(event?: FormEvent) {
    event?.preventDefault();
    if (password && !send.isPending && !block.left) send.mutate();
  }
  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-3">
      <PasswordField
        label={t.settings.currentPassword}
        name="password"
        autoComplete="current-password"
        value={password}
        error={wrong ? errorText(t, send.error!) : undefined}
        onChange={(event) => setPassword(event.target.value)}
      />
      {!wrong && (
        <FormError
          error={send.error}
          pending={send.isPending}
          onRetry={() => submit()}
        />
      )}
      <Wait left={block.left} />
      <div className="flex flex-wrap gap-2">
        <Button
          type="submit"
          size="profile"
          variant={danger ? "danger" : "primary"}
          className={danger ? DANGER : undefined}
          pending={send.isPending}
          disabled={!password || block.left > 0}
        >
          {action}
        </Button>
        {onCancel && (
          <Button size="profile" variant="secondary" onClick={onCancel}>
            {t.profile.cancel}
          </Button>
        )}
      </div>
    </form>
  );
}
