"use client";

import {
  keepPreviousData,
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import type { Reason } from "@/features/notifications/useNotifications";
import { api } from "@/shared/api/client";
import { errorText } from "@/shared/i18n/errorText";
import type { Locale } from "@/shared/i18n/locale";
import { useLocale, useT } from "@/shared/i18n/LocaleProvider";
import { showToast } from "@/shared/ui/toast";

export type { Reason };
export const REASONS: Reason[] = [
  "SPAM",
  "NUDITY",
  "HATE",
  "VIOLENCE",
  "FALSE_INFO",
  "OTHER",
];
export const TYPES = ["POST", "REEL", "COMMENT", "MESSAGE"] as const;
export type Type = (typeof TYPES)[number];
export type Status = "open" | "resolved";
export type Decision = "DISMISS" | "HIDE" | "RESTORE";
type ActionKind = Decision | "BAN" | "UNBAN";
type TargetKind = "POST" | "COMMENT" | "MESSAGE";
export type Target = { kind: TargetKind; targetId: string };

export type File = {
  id: string;
  url: string;
  mimeType: string;
  poster: string | null;
  text: string | null;
};
export type Person = {
  id: string;
  username: string;
  displayName: string | null;
  avatarMediaId: string | null;
  state: "ACTIVE" | "DEACTIVATED" | "DELETING" | "DELETED" | "BANNED";
  isAdmin: boolean;
};
type Counted = {
  type: Type;
  count: number;
  reasons: Partial<Record<Reason, number>>;
  lastAt: string;
};
export type ReportRow = Target &
  Counted & {
    author: Person | null;
    text: string | null;
    media: File | null;
    hidden: boolean;
  };
export type Report = Target &
  Counted & {
    open: boolean;
    content: {
      author: Person | null;
      text: string | null;
      media: File[];
      hidden: boolean;
      createdAt: string;
    } | null;
    history: Pick<
      Action,
      "id" | "kind" | "reason" | "adminName" | "createdAt"
    >[];
  };
export type Stats = {
  open: number;
  today: number;
  users: number;
  banned: number;
  hidden: number;
  days: { date: string; count: number }[];
};
export type User = Person & {
  createdAt: string;
  posts: number;
  reports: number;
};
export type Action = {
  id: string;
  kind: ActionKind;
  adminName: string;
  accountName: string;
  targetKind: TargetKind | null;
  reason: Reason | null;
  createdAt: string;
};

const KEY = ["admin"];
const POLL = 20_000;
export const keyOf = ({ kind, targetId }: Target) => `${kind}/${targetId}`;

export const useStats = () =>
  useQuery({
    queryKey: [...KEY, "stats"],
    queryFn: () => api<Stats>("/admin/stats"),
    refetchInterval: POLL,
  });

export type Filters = { status: Status; type: string; reason: string };
export const useReports = ({ status, type, reason }: Filters) =>
  useInfiniteQuery({
    queryKey: [...KEY, "reports", status, type, reason],
    queryFn: ({ pageParam }) => {
      const query = new URLSearchParams({ status, page: String(pageParam) });
      if (type) query.set("type", type);
      if (reason) query.set("reason", reason);
      return api<{ reports: ReportRow[]; nextPage: number | null }>(
        `/admin/reports?${query}`,
      );
    },
    initialPageParam: 0,
    getNextPageParam: (page) => page.nextPage,
    refetchInterval: POLL,
    staleTime: 0,
  });

export const useReport = (target: string | null) =>
  useQuery({
    queryKey: [...KEY, "report", target],
    queryFn: () => api<Report>(`/admin/reports/${target}`),
    enabled: target !== null,
    staleTime: 0,
  });

export const useUsers = (q: string, banned: boolean) =>
  useInfiniteQuery({
    queryKey: [...KEY, "users", q, banned],
    queryFn: ({ pageParam }) => {
      const query = new URLSearchParams({ q });
      if (banned) query.set("banned", "1");
      if (pageParam) query.set("cursor", pageParam);
      return api<{ users: User[]; nextCursor: string | null }>(
        `/admin/users?${query}`,
      );
    },
    initialPageParam: null as string | null,
    getNextPageParam: (page) => page.nextCursor,
    placeholderData: keepPreviousData,
    staleTime: 0,
  });

export const useActions = () =>
  useInfiniteQuery({
    queryKey: [...KEY, "actions"],
    queryFn: ({ pageParam }) =>
      api<{ actions: Action[]; nextCursor: string | null }>(
        `/admin/actions${pageParam ? `?cursor=${pageParam}` : ""}`,
      ),
    initialPageParam: null as string | null,
    getNextPageParam: (page) => page.nextCursor,
    staleTime: 0,
  });

// Забон фавран иваз мешавад. Агар сабт нашавад, забони пештара бармегардад.
export function useSaveLanguage() {
  const t = useT();
  const { locale, setLocale } = useLocale();
  return useMutation({
    mutationFn: (language: Locale) =>
      api("/admin/language", { method: "PATCH", body: { language } }),
    onMutate(language) {
      setLocale(language);
      return locale;
    },
    onError(error, _language, previous) {
      if (previous) setLocale(previous);
      showToast(errorText(t, error), "error");
    },
  });
}

type Input =
  | { action: Decision; target: Target; reason?: Reason }
  | { action: "BAN"; id: string; reason: Reason; report?: Target }
  | { action: "UNBAN"; id: string };

function send(input: Input) {
  if (input.action === "UNBAN")
    return api(`/admin/users/${input.id}/unban`, { method: "POST" });
  if (input.action === "BAN")
    return api(`/admin/users/${input.id}/ban`, {
      method: "POST",
      body: { reason: input.reason, report: input.report },
    });
  return api(`/admin/reports/${keyOf(input.target)}`, {
    method: "POST",
    body: { action: input.action, reason: input.reason },
  });
}

// Баъди ҳар қарор ва ҳар хато (шояд admin-и дигар зудтар буд) рӯйхатҳо аз нав гирифта мешаванд.
export function useDecide() {
  const t = useT();
  const client = useQueryClient();
  return useMutation({
    mutationFn: send,
    onSuccess: (_data, { action }) => showToast(t.admin.done[action]),
    onError: (error) => showToast(errorText(t, error), "error"),
    onSettled: () => client.invalidateQueries({ queryKey: KEY }),
  });
}
