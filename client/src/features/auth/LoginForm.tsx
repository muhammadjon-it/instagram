"use client";

import { SafeLink } from "@/shared/ui/SafeLink";
import { useState, type FormEvent } from "react";
import { z } from "zod";
import { useT } from "@/shared/i18n/LocaleProvider";
import { Button } from "@/shared/ui/button";
import { Field } from "@/shared/ui/input";
import { FormError } from "./FormError";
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
  // Баъди муваффақият то кушода шудани Home низ интизор мешавем.
  const busy = login.isPending || login.isSuccess;

  function submit(event?: FormEvent) {
    event?.preventDefault();
    if (!parsed.success || blocked || busy) return;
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
      <FormError error={login.error} pending={busy} onRetry={() => submit()} />
      {blocked && (
        <p className="px-1 text-sm text-muted tabular-nums">
          {t.auth.wait(formatTime(secondsLeft))}
        </p>
      )}
      <Button
        type="submit"
        size="auth"
        className="mt-1"
        pending={busy}
        disabled={!parsed.success || blocked}
      >
        {t.auth.login.submit}
      </Button>
      <Button asChild variant="ghost" size="auth">
        <SafeLink href="/password/reset">{t.auth.login.forgot}</SafeLink>
      </Button>
      <Button
        asChild
        variant="outline"
        size="auth"
        className="mt-8 border-primary text-primary"
      >
        <SafeLink href="/signup">{t.auth.login.toSignup}</SafeLink>
      </Button>
    </form>
  );
}
