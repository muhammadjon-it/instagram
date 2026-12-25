"use client";

import {
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
} from "@tanstack/react-query";
import { SESSION_KEY, useMe, type Session } from "@/features/auth/session";
import { api, type ApiError } from "@/shared/api/client";
import { errorText } from "@/shared/i18n/errorText";
import { useLocale, useT } from "@/shared/i18n/LocaleProvider";
import type { Locale } from "@/shared/i18n/locale";
import { showTheme, type Theme } from "@/shared/theme";
import { showToast } from "@/shared/ui/toast";

export type Settings = {
  theme: Theme;
  language: Locale;
  timeZone: string | null;
};

const patchMe = (client: QueryClient, settings: Partial<Settings>) =>
  client.setQueryData<Session>(
    SESSION_KEY,
    (session) =>
      session && { ...session, account: { ...session.account, ...settings } },
  );

// Интихоб фавран намоён мешавад. Агар сабт нашавад, ҳолати пештара бармегардад.
export function useSaveSettings() {
  const t = useT();
  const { locale, setLocale } = useLocale();
  const { theme, timeZone } = useMe();
  const client = useQueryClient();
  const show = (settings: Partial<Settings>) => {
    if (settings.language) setLocale(settings.language);
    if (settings.theme) showTheme(settings.theme);
    patchMe(client, settings);
  };
  return useMutation({
    mutationFn: (settings: Partial<Settings>) =>
      api<Settings>("/settings", { method: "PATCH", body: settings }),
    scope: { id: "settings" },
    async onMutate(settings) {
      // Ҷавоби пештар пурсидашудаи /auth/me интихоби навро ба кӯҳна барнагардонад.
      await client.cancelQueries({ queryKey: SESSION_KEY });
      show(settings);
      const before: Settings = { theme, timeZone, language: locale };
      return Object.fromEntries(
        Object.keys(settings).map((key) => [
          key,
          before[key as keyof Settings],
        ]),
      ) as Partial<Settings>;
    },
    onError(error: ApiError, _settings, before) {
      if (before) show(before);
      showToast(errorText(t, error), "error");
    },
  });
}

export type Method = "TOTP" | "EMAIL";
export type Security = {
  twoFactor: { method: Method; backupCodesLeft: number } | null;
  totpAvailable: boolean;
};
export const SECURITY_KEY = ["security"];
export const useSecurity = () =>
  useQuery({
    queryKey: SECURITY_KEY,
    queryFn: () => api<Security>("/security"),
    staleTime: 0,
  });

export type Device = {
  id: string;
  browser: string | null;
  system: string | null;
  createdAt: string;
  lastSeenAt: string;
  current: boolean;
};
export const DEVICES_KEY = ["security", "sessions"];
export const useDevices = () =>
  useQuery({
    queryKey: DEVICES_KEY,
    queryFn: () => api<{ sessions: Device[] }>("/security/sessions"),
    staleTime: 0,
  });

export type SavedAccount = {
  id: string;
  username: string;
  avatarMediaId: string | null;
  current: boolean;
  active: boolean;
};
export const accountsQuery = {
  queryKey: ["accounts"],
  queryFn: () => api<{ accounts: SavedAccount[] }>("/auth/accounts"),
  staleTime: 0,
};

export const post = <T>(path: string, body: object = {}) =>
  api<T>(path, { method: "POST", body });
