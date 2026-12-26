"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { CodeField } from "@/features/auth/CodeField";
import { FormError } from "@/features/auth/FormError";
import { ResendButton } from "@/features/auth/ResendButton";
import { SESSION_KEY, useMe, type Session } from "@/features/auth/session";
import type { ApiError } from "@/shared/api/client";
import { useT } from "@/shared/i18n/LocaleProvider";
import { Button } from "@/shared/ui/button";
import { Field } from "@/shared/ui/input";
import { showToast } from "@/shared/ui/toast";
import { PasswordForm } from "./PasswordForm";
import { post } from "./useSettings";

type Sent = { email: string; resendInSeconds: number };

// Ҳисоби бо SMS сохташуда: бе почта паролро барқарор кардан мумкин нест (R-021, R-283).
export function EmailConfirm() {
  const t = useT();
  const text = t.settings.emailConfirm;
  const me = useMe();
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState(me.email ?? "");
  const [problem, setProblem] = useState<string>();
  const [sent, setSent] = useState<Sent | null>(null);
  if (me.emailVerified) return null;
  const errors: Record<string, string> = t.auth.fieldErrors.email;
  return (
    <section className="flex flex-col gap-3 rounded-xl border border-line p-4">
      <h3 className="font-semibold">{text.title}</h3>
      <p className="text-sm text-muted">{text.hint}</p>
      {sent ? (
        <CodeStep sent={sent} onBack={() => setSent(null)} />
      ) : open ? (
        <>
          <Field
            label={t.auth.email}
            name="email"
            type="email"
            autoComplete="email"
            value={email}
            error={problem && (errors[problem] ?? t.errors.validationFailed)}
            onChange={(event) => {
              setEmail(event.target.value);
              setProblem(undefined);
            }}
          />
          <PasswordForm
            action={text.send}
            run={(password) =>
              post<Sent>("/security/email", { email, password }).catch(
                (error: ApiError) => {
                  setProblem(error.fieldErrors?.email?.code);
                  throw error;
                },
              )
            }
            onDone={setSent}
            onCancel={() => setOpen(false)}
          />
        </>
      ) : (
        <Button
          size="profile"
          className="self-start"
          onClick={() => setOpen(true)}
        >
          {text.open}
        </Button>
      )}
    </section>
  );
}

function CodeStep({ sent, onBack }: { sent: Sent; onBack: () => void }) {
  const t = useT();
  const client = useQueryClient();
  const [code, setCode] = useState("");
  const confirm = useMutation({
    mutationFn: () =>
      post<{ email: string }>("/security/email/confirm", { code }),
    onSuccess({ email }) {
      showToast(t.settings.emailConfirm.done);
      client.setQueryData<Session>(
        SESSION_KEY,
        (session) =>
          session && {
            ...session,
            account: { ...session.account, email, emailVerified: true },
          },
      );
    },
  });
  function submit(event?: FormEvent) {
    event?.preventDefault();
    if (code.length === 6 && !confirm.isPending) confirm.mutate();
  }
  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-3">
      <p className="break-words">{t.auth.code.sent(sent.email)}</p>
      <CodeField label={t.auth.code.label} value={code} onChange={setCode} />
      <FormError
        error={confirm.error}
        pending={confirm.isPending}
        onRetry={() => submit()}
      />
      <div className="flex flex-wrap gap-2">
        <Button
          type="submit"
          size="profile"
          pending={confirm.isPending}
          disabled={code.length !== 6}
        >
          {t.auth.code.submit}
        </Button>
        <Button size="profile" variant="secondary" onClick={onBack}>
          {t.auth.code.back}
        </Button>
      </div>
      <ResendButton
        seconds={sent.resendInSeconds}
        send={() => post<Sent>("/security/email/resend")}
        onSent={() => {
          setCode("");
          confirm.reset();
        }}
      />
    </form>
  );
}
