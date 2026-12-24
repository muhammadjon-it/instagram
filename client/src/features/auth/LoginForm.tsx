"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { z } from "zod";
import { errorText } from "@/shared/i18n/errorText";
import { useT } from "@/shared/i18n/LocaleProvider";
import { Button } from "@/shared/ui/button";
import { Field } from "@/shared/ui/input";
import { PasswordField } from "./PasswordField";
import { useLogin } from "./session";
import { formatTime, useCountdown } from "./useCountdown";

const loginSchema = z.object({
  username: z.string().trim().min(1),
  password: z.string().min(1),
});

export function LoginForm() {
  const t = useT();
  const login = useLogin();
  const [form, setForm] = useState({ username: "", password: "" });
  const [block, setBlock] = useState({ username: "", until: 0 });
  const secondsLeft = useCountdown(block.until);

  const parsed = loginSchema.safeParse(form);
  const name = form.username.trim().toLowerCase();
  // Манъ танҳо ба ҳамон ном дахл дорад.
  const blocked = secondsLeft > 0 && name === block.username;
  const { error } = login;
  const canRetry = error && (error.status === 0 || error.status >= 500);

  function submit(event?: FormEvent) {
    event?.preventDefault();
    if (!parsed.success || blocked || login.isPending) return;
    login.mutate(parsed.data, {
      onError(failure) {
        if (failure.retryAfterSeconds)
          setBlock({
            username: name,
            until: Date.now() + failure.retryAfterSeconds * 1000,
          });
      },
    });
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-3">
      <h1 className="mb-3 text-xl font-semibold">{t.auth.login.title}</h1>
      <Field
        label={t.auth.username}
        name="username"
        autoComplete="username"
        autoCapitalize="none"
        spellCheck={false}
        value={form.username}
        onChange={(event) => setForm({ ...form, username: event.target.value })}
      />
      <PasswordField
        name="password"
        autoComplete="current-password"
        value={form.password}
        onChange={(event) => setForm({ ...form, password: event.target.value })}
      />
      {error && (
        <div className="flex items-center justify-between gap-3 px-1 text-sm text-danger-ink">
          <p role="alert">{errorText(t, error)}</p>
          {canRetry && (
            <Button
              variant="secondary"
              pending={login.isPending}
              onClick={() => submit()}
            >
              {t.common.retry}
            </Button>
          )}
        </div>
      )}
      {blocked && (
        <p className="px-1 text-sm text-muted tabular-nums">
          {t.auth.wait(formatTime(secondsLeft))}
        </p>
      )}
      <Button
        type="submit"
        size="auth"
        className="mt-1"
        pending={login.isPending}
        disabled={!parsed.success || blocked}
      >
        {t.auth.login.submit}
      </Button>
      <Button asChild variant="ghost" size="auth">
        <Link href="/forgot-password">{t.auth.login.forgot}</Link>
      </Button>
      <Button asChild variant="outline" size="auth" className="mt-8">
        <Link href="/signup">{t.auth.login.toSignup}</Link>
      </Button>
    </form>
  );
}
