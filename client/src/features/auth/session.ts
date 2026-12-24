"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import { api } from "@/shared/api/client";
import { useLocale } from "@/shared/i18n/LocaleProvider";
import type { Locale } from "@/shared/i18n/locale";
import type { SignupForm } from "./signupSchema";

export type Account = {
  id: string;
  username: string;
  displayName: string | null;
  bio: string | null;
  avatarMediaId: string | null;
  accountType: "PERSONAL" | "BUSINESS";
  visibility: "PUBLIC" | "PRIVATE";
  email: string;
  language: Locale;
};

export type Session = {
  account: Account;
  unread?: { messages?: number; notifications?: number };
};

export const SESSION_KEY = ["me"];

const useSession = <T>(select: (session: Session) => T) =>
  useQuery({
    queryKey: SESSION_KEY,
    queryFn: () => api<Session>("/auth/me"),
    select,
  }).data as T; // SessionProvider маълумотро пеш аз саҳифа мегузорад

// Корбари воридшуда. Танҳо дар саҳифаҳои app/(app).
export const useMe = () => useSession((session) => session.account);
export const useUnread = () => useSession((session) => session.unread);

// Саҳифаро пурра аз нав мекушояд, то аз корбари пештара дар хотираи браузер чизе намонад.
const open = (path: string) => window.location.replace(path);

function useEnter() {
  const { setLocale } = useLocale();
  return ({ account }: Session) => {
    setLocale(account.language);
    open("/");
  };
}

export const useLogin = () =>
  useMutation({
    mutationFn: (body: { username: string; password: string }) =>
      api<Session>("/auth/login", { method: "POST", body }),
    onSuccess: useEnter(),
  });

export const useLogout = () =>
  useMutation({
    mutationFn: () => api("/auth/logout", { method: "POST", body: {} }),
    onSuccess: () => open("/login"),
  });

export type CodeSent = { email: string; resendInSeconds: number };

export function useSignup() {
  const { locale } = useLocale();
  return useMutation({
    mutationFn: (form: SignupForm) =>
      api<CodeSent>("/auth/signup", {
        method: "POST",
        body: { ...form, language: locale },
      }),
  });
}

export function useResendCode() {
  const { locale } = useLocale();
  return useMutation({
    mutationFn: () =>
      api<CodeSent>("/auth/signup/resend", {
        method: "POST",
        body: { language: locale },
      }),
  });
}

export function useVerifyCode() {
  const { locale } = useLocale();
  return useMutation({
    mutationFn: (code: string) =>
      api<Session>("/auth/signup/verify", {
        method: "POST",
        body: { code, language: locale },
      }),
    onSuccess: useEnter(),
  });
}
