"use client";

import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
  type InfiniteData,
  type QueryClient,
} from "@tanstack/react-query";
import { SESSION_KEY, type Session } from "@/features/auth/session";
import reasons from "@/features/interactions/messages";
import type { Media } from "@/features/posts/api";
import type { FollowStatus } from "@/features/profile/useProfile";
import { api } from "@/shared/api/client";
import { errorText } from "@/shared/i18n/errorText";
import { useT } from "@/shared/i18n/LocaleProvider";
import { showToast } from "@/shared/ui/toast";

// Тартиб ҳамон аст, ки дар Settings нишон дода мешавад. Рӯйхати сервер: server/src/services/notify.js.
export const KINDS = [
  "LIKE",
  "COMMENT",
  "REPLY",
  "COMMENT_LIKE",
  "MENTION",
  "REPOST",
  "FOLLOW",
  "FOLLOW_REQUEST",
  "FOLLOW_ACCEPTED",
  "STORY_LIKE",
  "STORY_MENTION",
  "POST_TAG",
  "COLLAB_INVITE",
  "COLLAB_ACCEPTED",
  "COLLECTION_INVITE",
  "CHAT_EVENT",
  "SAVE_REMINDER",
  "COUNTDOWN",
  "MESSAGE",
  "STORY_REPLY",
  "LIVE_STARTED",
  "LIVE_INVITE",
  "INSTANT_SCREENSHOT",
] as const;
export type Kind = (typeof KINDS)[number];
export type Reason = keyof typeof reasons.tg.reasons;

export type Notification = {
  id: string;
  kind: Kind | "CONTENT_REMOVED"; // онро хомӯш кардан мумкин нест, пас дар KINDS нест
  removed: { kind: string; reason: Reason } | null;
  actor: {
    id: string;
    username: string;
    displayName: string | null;
    avatarMediaId: string | null;
    followStatus: FollowStatus;
  };
  post: { id: string; media: Media | null } | null;
  story: { id: string; username: string; media: Media | null } | null;
  liveId: string | null;
  conversationId: string | null; // паём ва ҷавоб ба Story
  collectionId: string | null; // даъват ба маҷмуаи муштарак
  available: boolean;
  text: string | null;
  createdAt: string;
  read: boolean;
};
export type Filter = "all" | "following";
type Page = { notifications: Notification[]; nextCursor: string | null };

const KEY = ["notifications"];
const POLL = 30_000;

export const useNotifications = (filter: Filter) =>
  useInfiniteQuery({
    queryKey: [...KEY, filter],
    queryFn: ({ pageParam }) =>
      api<Page>(
        `/notifications?filter=${filter}${pageParam ? `&cursor=${pageParam}` : ""}`,
      ),
    initialPageParam: null as string | null,
    getNextPageParam: (page) => page.nextCursor,
    staleTime: 0,
  });

// Шумораи нохонда ҳар 30 сония ва ҳангоми баргаштан ба саҳифа нав мешавад (007, D4). Паёми нав онро фавран нав мекунад (direct/live.ts).
export const useUnreadUpdates = () =>
  useQuery({
    queryKey: SESSION_KEY,
    queryFn: () => api<Session>("/auth/me"),
    refetchInterval: POLL,
    refetchOnWindowFocus: "always",
    notifyOnChangeProps: [],
  });

const setUnread = (
  client: QueryClient,
  change: (count: number) => number,
): void => {
  client.setQueryData<Session>(
    SESSION_KEY,
    (session) =>
      session && {
        ...session,
        unread: {
          ...session.unread,
          notifications: Math.max(
            0,
            change(session.unread?.notifications ?? 0),
          ),
        },
      },
  );
};
const setRead = (client: QueryClient, id?: string) =>
  client.setQueriesData<InfiniteData<Page>>(
    { queryKey: KEY },
    (data) =>
      data && {
        ...data,
        pages: data.pages.map((page) => ({
          ...page,
          notifications: page.notifications.map((row) =>
            id === undefined || row.id === id ? { ...row, read: true } : row,
          ),
        })),
      },
  );

// Бе id: ҳама. Хондан фавран намоён мешавад, баъд рақам аз ҷавоби сервер гирифта мешавад.
export function useRead() {
  const t = useT();
  const client = useQueryClient();
  return useMutation({
    mutationFn: (id?: string) =>
      api<{ unread: number }>(
        id ? `/notifications/${id}/read` : "/notifications/read",
        { method: "POST" },
      ),
    async onMutate(id) {
      await client.cancelQueries({ queryKey: SESSION_KEY });
      setRead(client, id);
      setUnread(client, (count) => (id ? count - 1 : 0));
    },
    onSuccess: ({ unread }) => setUnread(client, () => unread),
    onError(error) {
      client.invalidateQueries({ queryKey: KEY });
      client.invalidateQueries({ queryKey: SESSION_KEY });
      showToast(errorText(t, error), "error");
    },
  });
}
