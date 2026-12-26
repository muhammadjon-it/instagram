"use client";

import { SafeLink } from "@/shared/ui/SafeLink";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { useT } from "@/shared/i18n/LocaleProvider";
import { Button } from "@/shared/ui/button";
import { Field } from "@/shared/ui/input";
import { BirthDateField } from "./BirthDateField";
import { CodeForm } from "./CodeForm";
import { FormError } from "./FormError";
import { PasswordField } from "./PasswordField";
import { useSignup, type CodeSent } from "./session";
import {
  checkForm,
  splitContact,
  type FieldCodes,
  type SignupForm,
} from "./signupSchema";
import { formatTime, useCountdown } from "./useCountdown";

const toCodes = (errors: Record<string, { code: string }> = {}): FieldCodes =>
  Object.fromEntries(
    Object.entries(errors).map(([field, { code }]) => [field, code]),
  );

// Почта ва рақам дар экран як майдонанд.
type Values = Omit<SignupForm, "email" | "channel" | "phone"> & {
  contact: string;
};

// onLogin: форма дар равзанаи «Иваз кардани ҳисоб» аст, аккаунти нав ба рӯйхат илова мешавад.
export function SignupForm({ onLogin }: { onLogin?: () => void }) {
  const t = useT();
  const signup = useSignup();
  const formRef = useRef<HTMLFormElement>(null);
  const [form, setForm] = useState<Values>({
    contact: "",
    password: "",
    username: "",
    birthDate: "",
    displayName: "",
  });
  const [codes, setCodes] = useState<FieldCodes>({});
  const [sent, setSent] = useState<CodeSent | null>(null);
  const [waitUntil, setWaitUntil] = useState(0);
  const secondsLeft = useCountdown(waitUntil);

  // Фокус ба майдони якуми нодуруст.
  useEffect(() => {
    formRef.current
      ?.querySelector<HTMLElement>('[aria-invalid="true"]')
      ?.focus();
  }, [codes]);

  function change(field: keyof Values, value: string) {
    setForm({ ...form, [field]: value });
    if (field === "contact") {
      setCodes({ ...codes, email: undefined, phone: undefined });
      setWaitUntil(0);
      signup.reset();
    } else if (codes[field]) setCodes({ ...codes, [field]: undefined });
  }
  const text = (field: keyof Values): string | undefined => {
    if (field === "contact") {
      if (codes.email === "REQUIRED") return t.auth.contactRequired;
      return errorOf("phone") ?? errorOf("email");
    }
    return errorOf(field);
  };
  function errorOf(field: keyof SignupForm) {
    const code = codes[field];
    const texts: Record<string, string> = t.auth.fieldErrors[field];
    return code && (texts[code] ?? t.errors.validationFailed);
  }
  const input = (field: keyof Values) => ({
    name: field,
    value: form[field],
    error: text(field),
    onChange: (event: { target: { value: string } }) =>
      change(field, event.target.value),
  });

  function submit(event?: FormEvent) {
    event?.preventDefault();
    if (signup.isPending) return;
    const { contact, ...rest } = form;
    const body = { ...rest, ...splitContact(contact) };
    const wrong = checkForm(body);
    setCodes(wrong);
    if (Object.keys(wrong).length) return;
    signup.mutate(body, {
      onSuccess: setSent,
      onError(error) {
        setCodes(toCodes(error.fieldErrors));
        if (error.retryAfterSeconds)
          setWaitUntil(Date.now() + error.retryAfterSeconds * 1000);
      },
    });
  }

  // Форма дар зер мемонад: агар ном дар ин миён банд шавад, маълумот аз даст намеравад.
  return (
    <>
      {sent && (
        <CodeForm
          key={sent.phone ?? sent.email}
          sent={sent}
          add={Boolean(onLogin)}
          toEmail={() => {
            setSent(null);
            change("contact", "");
            requestAnimationFrame(() =>
              formRef.current?.querySelector("input")?.focus(),
            );
          }}
          onBack={(errors) => {
            setSent(null);
            setCodes(toCodes(errors));
          }}
        />
      )}
      <form
        ref={formRef}
        onSubmit={submit}
        noValidate
        hidden={sent !== null}
        className={sent ? undefined : "flex flex-col gap-3"}
      >
        <h1 className="mb-3 text-xl font-semibold">{t.auth.signup.title}</h1>
        <Field
          {...input("contact")}
          label={t.auth.contact}
          inputMode="email"
          autoComplete="email"
          autoCapitalize="none"
          spellCheck={false}
        />
        <PasswordField {...input("password")} autoComplete="new-password" />
        <BirthDateField
          error={text("birthDate")}
          onChange={(value) => change("birthDate", value)}
        />
        <Field
          {...input("displayName")}
          label={t.auth.displayName}
          autoComplete="name"
        />
        <Field
          {...input("username")}
          label={t.auth.username}
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
        />
        {!signup.error?.fieldErrors && (
          <FormError
            error={signup.error}
            pending={signup.isPending}
            onRetry={() => submit()}
          />
        )}
        {secondsLeft > 0 && (
          <p className="px-1 text-sm text-muted tabular-nums">
            {t.auth.wait(formatTime(secondsLeft))}
          </p>
        )}
        <Button
          type="submit"
          size="auth"
          className="mt-3"
          pending={signup.isPending}
        >
          {t.auth.signup.submit}
        </Button>
        {onLogin ? (
          <Button variant="outline" size="auth" onClick={onLogin}>
            {t.auth.signup.toLogin}
          </Button>
        ) : (
          <Button asChild variant="outline" size="auth">
            <SafeLink href="/login">{t.auth.signup.toLogin}</SafeLink>
          </Button>
        )}
      </form>
    </>
  );
}
