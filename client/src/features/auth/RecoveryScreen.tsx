"use client";

import { useMutation } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { api, type ApiError } from "@/shared/api/client";
import { LanguageSelect } from "@/shared/i18n/LanguageSelect";
import { useLocale, useT } from "@/shared/i18n/LocaleProvider";
import { Button } from "@/shared/ui/button";
import { Field } from "@/shared/ui/input";
import { Logo } from "@/shared/ui/Logo";
import { SafeLink } from "@/shared/ui/SafeLink";
import { useBlock, Wait } from "./Block";
import { CodeField } from "./CodeField";
import { FormError } from "./FormError";
import { leaveNotice } from "./notice";
import { PasswordField } from "./PasswordField";
import { ResendButton } from "./ResendButton";
import { isPhone } from "./signupSchema";

type Sent = { resendInSeconds: number };
const post = <T,>(path: string, body: object) =>
  api<T>(`/auth/recovery${path}`, { method: "POST", body });

// «Паролро фаромӯш кардам» (R-021): ном, рақам ё почта → рамз → пароли нав.
export function RecoveryScreen() {
  const [step, setStep] = useState<"login" | "code" | "password">("login");
  const [login, setLogin] = useState("");
  const [sent, setSent] = useState<Sent>({ resendInSeconds: 0 });
  const [error, setError] = useState<ApiError | null>(null);
  const restart = (failure?: ApiError) => {
    setError(failure ?? null);
    setStep("login");
  };
  return (
    <main className="flex min-h-dvh flex-col px-6 py-6">
      <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center">
        <Logo className="mb-6 size-12" />
        {step === "login" && (
          <AskCode
            login={login}
            setLogin={setLogin}
            failure={error}
            onSent={(data) => {
              setSent(data);
              setStep("code");
            }}
          />
        )}
        {step === "code" && (
          <CheckCode
            login={login}
            sent={sent}
            onDone={() => setStep("password")}
            onBack={restart}
          />
        )}
        {step === "password" && <NewPassword onExpired={restart} />}
      </div>
      <footer className="mt-8 flex justify-center">
        <LanguageSelect />
      </footer>
    </main>
  );
}

function AskCode({
  login,
  setLogin,
  failure,
  onSent,
}: {
  login: string;
  setLogin: (login: string) => void;
  failure: ApiError | null;
  onSent: (sent: Sent) => void;
}) {
  const t = useT();
  const { locale } = useLocale();
  const block = useBlock(failure);
  const ask = useMutation({
    mutationFn: () => post<Sent>("", { login: login.trim(), language: locale }),
    onSuccess: onSent,
    onError: block.onError,
  });
  function submit(event?: FormEvent) {
    event?.preventDefault();
    if (login.trim() && !ask.isPending && !block.left) ask.mutate();
  }
  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-3">
      <h1 className="text-xl font-semibold">{t.auth.recovery.title}</h1>
      <p className="mb-3 text-muted">{t.auth.recovery.hint}</p>
      <Field
        label={t.auth.loginName}
        name="login"
        autoComplete="username"
        autoCapitalize="none"
        spellCheck={false}
        autoFocus
        maxLength={254}
        value={login}
        onChange={(event) => setLogin(event.target.value)}
      />
      <FormError
        error={ask.error ?? (ask.isPending ? null : failure)}
        pending={ask.isPending}
        onRetry={() => submit()}
      />
      <Wait left={block.left} />
      <Button
        type="submit"
        size="auth"
        className="mt-1"
        pending={ask.isPending}
        disabled={!login.trim() || block.left > 0}
      >
        {t.auth.recovery.send}
      </Button>
      <Button asChild variant="outline" size="auth">
        <SafeLink href="/login">{t.auth.recovery.toLogin}</SafeLink>
      </Button>
    </form>
  );
}

function CheckCode({
  login,
  sent,
  onDone,
  onBack,
}: {
  login: string;
  sent: Sent;
  onDone: () => void;
  onBack: () => void;
}) {
  const t = useT();
  const { locale } = useLocale();
  const [code, setCode] = useState("");
  const sms = isPhone(login);
  const length = sms ? 4 : 6;
  const block = useBlock();
  const verify = useMutation({
    mutationFn: () => post("/verify", { code }),
    onSuccess: onDone,
    onError: block.onError,
  });
  function submit(event?: FormEvent) {
    event?.preventDefault();
    if (code.length === length && !verify.isPending && !block.left)
      verify.mutate();
  }
  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-3">
      <h1 className="text-xl font-semibold">{t.auth.code.title}</h1>
      <p className="mb-3 break-words text-muted">
        {sms
          ? t.auth.recovery.sentSms(login.trim())
          : t.auth.recovery.sent(login.trim())}
      </p>
      <CodeField
        length={length}
        label={t.auth.code.label}
        value={code}
        onChange={setCode}
      />
      <FormError
        error={verify.error}
        pending={verify.isPending}
        onRetry={() => submit()}
      />
      <Wait left={block.left} />
      <Button
        type="submit"
        size="auth"
        className="mt-1"
        pending={verify.isPending}
        disabled={code.length !== length || block.left > 0}
      >
        {t.auth.code.submit}
      </Button>
      <ResendButton
        seconds={sent.resendInSeconds}
        send={() => post<Sent>("/resend", { language: locale })}
        onSent={() => {
          setCode("");
          verify.reset();
        }}
      />
      <Button variant="outline" size="auth" onClick={() => onBack()}>
        {t.auth.code.back}
      </Button>
    </form>
  );
}

function NewPassword({ onExpired }: { onExpired: (error: ApiError) => void }) {
  const t = useT();
  const [password, setPassword] = useState("");
  const save = useMutation({
    mutationFn: () => post("/password", { password }),
    onSuccess() {
      leaveNotice({ kind: "passwordReset" });
      window.location.replace("/login");
    },
    onError: (error) => error.code === "TICKET_EXPIRED" && onExpired(error),
  });
  const code = save.error?.fieldErrors?.password
    ?.code as keyof typeof t.auth.fieldErrors.password;
  const busy = save.isPending || save.isSuccess;
  function submit(event?: FormEvent) {
    event?.preventDefault();
    if (password && !busy) save.mutate();
  }
  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-3">
      <h1 className="text-xl font-semibold">{t.auth.recovery.newTitle}</h1>
      <p className="mb-3 text-muted">{t.auth.recovery.newHint}</p>
      <PasswordField
        label={t.auth.recovery.newPassword}
        name="password"
        autoComplete="new-password"
        autoFocus
        error={code && t.auth.fieldErrors.password[code]}
        value={password}
        onChange={(event) => {
          setPassword(event.target.value);
          save.reset();
        }}
      />
      {!code && (
        <FormError error={save.error} pending={busy} onRetry={() => submit()} />
      )}
      <Button
        type="submit"
        size="auth"
        className="mt-1"
        pending={busy}
        disabled={!password}
      >
        {t.auth.recovery.save}
      </Button>
    </form>
  );
}
