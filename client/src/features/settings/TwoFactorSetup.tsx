"use client";

import { useMutation } from "@tanstack/react-query";
import { useMemo, useState, type FormEvent } from "react";
import { useBlock, Wait } from "@/features/auth/Block";
import { CodeField } from "@/features/auth/CodeField";
import { FormError } from "@/features/auth/FormError";
import { ResendButton } from "@/features/auth/ResendButton";
import { qrMatrix } from "@/features/profile/qr";
import { QrCode } from "@/features/profile/QrCode";
import type { ApiError } from "@/shared/api/client";
import { useT } from "@/shared/i18n/LocaleProvider";
import { Button } from "@/shared/ui/button";
import { post } from "./useSettings";

export type Setup =
  | { secret: string; uri: string }
  | { emailHint: string; resendInSeconds: number };

// То тасдиқи рамз ҳолати пешинаи 2FA иваз намешавад.
export function TwoFactorSetup({
  setup,
  onDone,
  onBack,
}: {
  setup: Setup;
  onDone: (codes: string[]) => void;
  onBack: (error?: ApiError) => void;
}) {
  const t = useT();
  const text = t.settings.twoFactor;
  const [code, setCode] = useState("");
  const block = useBlock();
  const confirm = useMutation({
    mutationFn: () =>
      post<{ backupCodes: string[] }>("/security/two-factor/confirm", { code }),
    onSuccess: ({ backupCodes }) => onDone(backupCodes),
    onError(error) {
      if (error.code === "TICKET_EXPIRED") onBack(error);
      else block.onError(error);
    },
  });
  function submit(event?: FormEvent) {
    event?.preventDefault();
    if (code.length === 6 && !confirm.isPending && !block.left)
      confirm.mutate();
  }
  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-3">
      {"uri" in setup ? (
        <AppKey {...setup} />
      ) : (
        <p className="break-words">{t.auth.code.sent(setup.emailHint)}</p>
      )}
      <CodeField label={t.auth.code.label} value={code} onChange={setCode} />
      <FormError
        error={confirm.error}
        pending={confirm.isPending}
        onRetry={() => submit()}
      />
      <Wait left={block.left} />
      <div className="flex flex-wrap gap-2">
        <Button
          type="submit"
          size="profile"
          pending={confirm.isPending}
          disabled={code.length !== 6 || block.left > 0}
        >
          {text.confirm}
        </Button>
        <Button size="profile" variant="secondary" onClick={() => onBack()}>
          {t.profile.cancel}
        </Button>
      </div>
      {"emailHint" in setup && (
        <ResendButton
          seconds={setup.resendInSeconds}
          send={() => post("/security/two-factor/resend")}
          onSent={() => {
            setCode("");
            confirm.reset();
          }}
        />
      )}
    </form>
  );
}

function AppKey({ secret, uri }: { secret: string; uri: string }) {
  const t = useT();
  const text = t.settings.twoFactor;
  const matrix = useMemo(() => qrMatrix(uri), [uri]);
  return (
    <>
      <p>{text.scan}</p>
      {matrix && (
        <QrCode
          matrix={matrix}
          label={text.qr}
          className="mx-auto max-w-60 rounded-xl"
        />
      )}
      <p className="text-sm text-muted">{text.byHand}</p>
      <p className="mb-2 rounded-xl bg-surface p-3 text-center font-mono break-words select-all">
        {secret.match(/.{1,4}/g)!.join(" ")}
      </p>
    </>
  );
}
