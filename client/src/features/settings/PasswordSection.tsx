"use client";

import { useMutation } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { useBlock, Wait } from "@/features/auth/Block";
import { FormError } from "@/features/auth/FormError";
import { leaveNotice } from "@/features/auth/notice";
import { PasswordField } from "@/features/auth/PasswordField";
import { openPage } from "@/features/auth/session";
import { Toggle } from "@/features/profile/Toggle";
import { errorText } from "@/shared/i18n/errorText";
import { useT } from "@/shared/i18n/LocaleProvider";
import { Button } from "@/shared/ui/button";
import { showToast } from "@/shared/ui/toast";
import { EmailConfirm } from "./EmailConfirm";
import { post } from "./useSettings";

const EMPTY = { password: "", newPassword: "" };

export function PasswordSection() {
  return (
    <div className="flex flex-col gap-8">
      <EmailConfirm />
      <ChangePassword />
    </div>
  );
}

function ChangePassword() {
  const t = useT();
  const [form, setForm] = useState(EMPTY);
  const [logoutAll, setLogoutAll] = useState(false);
  const block = useBlock();
  const save = useMutation({
    mutationFn: () => post("/security/password", { ...form, logoutAll }),
    onSuccess() {
      if (logoutAll) {
        leaveNotice({ kind: "passwordChanged" });
        openPage("/login");
        return;
      }
      setForm(EMPTY);
      showToast(t.settings.passwordSaved);
    },
    onError: block.onError,
  });
  const wrong = save.error?.code === "PASSWORD_WRONG";
  const fields = save.error?.fieldErrors;
  const code = (fields?.newPassword ?? fields?.password)
    ?.code as keyof typeof t.auth.fieldErrors.password;
  const change = (field: keyof typeof EMPTY, value: string) => {
    setForm({ ...form, [field]: value });
    if (!save.isPending) save.reset();
  };
  const ready = form.password && form.newPassword && !block.left;
  function submit(event?: FormEvent) {
    event?.preventDefault();
    if (ready && !save.isPending) save.mutate();
  }
  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-3">
      <PasswordField
        label={t.settings.currentPassword}
        name="password"
        autoComplete="current-password"
        value={form.password}
        error={wrong ? errorText(t, save.error!) : undefined}
        onChange={(event) => change("password", event.target.value)}
      />
      <PasswordField
        label={t.auth.recovery.newPassword}
        name="newPassword"
        autoComplete="new-password"
        value={form.newPassword}
        error={code && t.auth.fieldErrors.password[code]}
        onChange={(event) => change("newPassword", event.target.value)}
      />
      <Toggle
        label={t.settings.logoutAll}
        checked={logoutAll}
        onChange={setLogoutAll}
      />
      {!wrong && !code && (
        <FormError
          error={save.error}
          pending={save.isPending}
          onRetry={() => submit()}
        />
      )}
      <Wait left={block.left} />
      <Button
        type="submit"
        size="profile"
        className="self-start"
        pending={save.isPending}
        disabled={!ready}
      >
        {t.settings.savePassword}
      </Button>
    </form>
  );
}
