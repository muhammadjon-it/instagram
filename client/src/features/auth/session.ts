"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { api } from "@/shared/api/client";
import { useLocale } from "@/shared/i18n/LocaleProvider";
import type { Locale } from "@/shared/i18n/locale";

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

const ME = ["me"];

// Корбари воридшуда. Хатои 401: вуруд нест.
export const useMe = () =>
  useQuery({
    queryKey: ME,
    queryFn: () => api<{ account: Account }>("/auth/me"),
    select: (data) => data.account,
  });

export function useLogin() {
  const queryClient = useQueryClient();
  const router = useRouter();
  const { setLocale } = useLocale();
  return useMutation({
    mutationFn: (body: { username: string; password: string }) =>
      api<{ account: Account }>("/auth/login", { method: "POST", body }),
    onSuccess(data) {
      queryClient.clear(); // маълумоти корбари пештара намемонад
      queryClient.setQueryData(ME, data);
      setLocale(data.account.language);
      router.replace("/");
    },
  });
}

export function useLogout() {
  const queryClient = useQueryClient();
  const router = useRouter();
  return useMutation({
    mutationFn: () => api("/auth/logout", { method: "POST", body: {} }),
    onSuccess() {
      queryClient.clear();
      router.replace("/login");
    },
  });
}
