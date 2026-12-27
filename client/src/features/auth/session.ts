"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import { api } from "@/shared/api/client";
import { useLocale } from "@/shared/i18n/LocaleProvider";
import type { Locale } from "@/shared/i18n/locale";
import type { Theme } from "@/shared/theme";
import { startProgress } from "@/shared/ui/NavProgress";
import type { SignupForm } from "./signupSchema";

export type Account = {
  id: string;
  username: string;
  displayName: string | null;
  bio: string | null;
  avatarMediaId: string | null;
  accountType: "PERSONAL" | "BUSINESS";
  visibility: "PUBLIC" | "PRIVATE";
  // null: ҳисоб бо SMS сохта шуд, почта ҳанӯз нест
  email: string | null;
  emailVerified: boolean;
  phone: string | null;
  role: "USER" | "ADMIN";
  language: Locale;
  theme: Theme;
  // null: минтақаи браузер
  timeZone: string | null;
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

// Вуруди нотамом: қадами дуюм ё ҳисоби дар интизори ҳазф. Сессия ҳанӯз нест.
export type TwoFactorStep =
  | { next: "TWO_FACTOR"; method: "TOTP" }
  | {
      next: "TWO_FACTOR";
      method: "EMAIL";
      emailHint: string;
      resendInSeconds: number;
    };
export type RestoreStep = { next: "RESTORE"; deleteAt: string };
export type NextStep = TwoFactorStep | RestoreStep;
export type LoginResult = Session | NextStep;

// Варақаҳои дигари браузер ҳам ба ҳисоби нав мегузаранд (R-032).
export const ACCOUNT_CHANNEL = "ig_account";
function tellTabs() {
  const channel = new BroadcastChannel(ACCOUNT_CHANNEL);
  channel.postMessage("changed");
  channel.close();
}

// Саҳифаро пурра аз нав мекушояд, то аз корбари пештара дар хотираи браузер чизе намонад.
let leaving = false;
export const isLeaving = () => leaving;
export const openPage = (path: string) => {
  leaving = true;
  tellTabs();
  startProgress();
  window.location.replace(path);
};

function useEnter() {
  const { setLocale } = useLocale();
  return (result: LoginResult) => {
    if ("next" in result) return;
    setLocale(result.account.language);
    openPage("/");
  };
}

export const useLogin = () =>
  useMutation({
    mutationFn: (body: { username: string; password: string; add?: boolean }) =>
      api<LoginResult>("/auth/login", { method: "POST", body }),
    onSuccess: useEnter(),
  });

export const useTwoFactor = () =>
  useMutation({
    mutationFn: (body: { code: string } | { backupCode: string }) =>
      api<LoginResult>("/auth/two-factor", { method: "POST", body }),
    onSuccess: useEnter(),
  });
export const resendTwoFactor = () =>
  api<{ resendInSeconds: number }>("/auth/two-factor/resend", {
    method: "POST",
    body: {},
  });
export const useRestore = () =>
  useMutation({
    mutationFn: () =>
      api<Session>("/auth/restore", { method: "POST", body: {} }),
    onSuccess: useEnter(),
  });

export const useSwitchAccount = () =>
  useMutation({
    mutationFn: (accountId: string) =>
      api<Session>("/auth/switch", { method: "POST", body: { accountId } }),
    onSuccess: useEnter(),
  });

// all: ҳамаи ҳисобҳои ин браузер. Вагарна сервер ба ҳисоби боқимонда мегузарад.
export function useLogout() {
  const { setLocale } = useLocale();
  return useMutation({
    mutationFn: ({ all }: { all: boolean }) =>
      api<{ next?: "ACCOUNT"; account?: Account }>("/auth/logout", {
        method: "POST",
        body: { all },
      }),
    onSuccess({ account }) {
      if (account) setLocale(account.language);
      openPage(account ? "/" : "/login");
    },
  });
}

// phone: рамзи 4-рақама бо SMS рафт, вагарна рамзи 6-рақама ба почта.
export type CodeSent = (
  { email: string; phone?: undefined } | { phone: string; email?: undefined }
) & { resendInSeconds: number };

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

export function useVerifyCode(add: boolean) {
  const { locale } = useLocale();
  return useMutation({
    mutationFn: (code: string) =>
      api<Session>("/auth/signup/verify", {
        method: "POST",
        body: { code, language: locale, ...(add && { add }) },
      }),
    onSuccess: useEnter(),
  });
}
