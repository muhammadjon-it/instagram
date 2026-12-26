"use client";

import type { Audio } from "@/features/posts/api";
import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
  type InfiniteData,
  type QueryClient,
} from "@tanstack/react-query";
import type { Account } from "@/features/interactions/api";
import type { Media, Post } from "@/features/posts/api";
import type { Profile } from "@/features/profile/useProfile";
import { api } from "@/shared/api/client";
import type { Font } from "./TextStyle";

// NEW: ранга, CLOSE: сабз, SEEN: хокистарӣ, SEEN_CLOSE: хокистарӣ бо аломати сабз.
export type Ring = "NEW" | "CLOSE" | "SEEN" | "SEEN_CLOSE" | null;
export type Audience = "ALL" | "CLOSE_FRIENDS" | "LIST";

// x ва y (0–1): ҷойи элемент дар ҷойи озоди чорчӯба. 0 — канори чап ё боло, 1 — рост ё поён.
// id: элементи Story-и мавҷуд ҳангоми таҳрир (020-AC11).
type Place = { x: number; y: number };
export type Stroke = { color: string; width: number; points: number[] };
type TextData = {
  kind: "TEXT";
  text: string;
  font: Font;
  color: string;
  background: string | null;
  size: number;
};
type DrawData = { kind: "DRAW"; strokes: Stroke[] };
export type ElementInput = Place & { id?: string } & (
    | {
        kind: "QUIZ";
        question: string;
        options: string[];
        correct: number;
      }
    | { kind: "COUNTDOWN"; name: string; endsAt: string }
    | { kind: "ADD_YOURS"; prompt: string; chainId?: string }
    | TextData
    | DrawData
    | { kind: "POLL"; question: string | null; options: string[] }
    | { kind: "QUESTION"; question: string }
    | { kind: "SLIDER"; question: string | null; emoji: string }
    | { kind: "LINK"; url: string; text: string | null }
    | { kind: "MENTION"; accountId: string; username: string }
    | { kind: "STICKER"; sticker: string; scale: number }
  );
export type StoryElement = { id: string } & Place &
  (
    | {
        kind: "QUIZ";
        question: string;
        options: string[];
        answer: number | null;
        correct: number | null;
        results: number[] | null;
      }
    | { kind: "COUNTDOWN"; name: string; endsAt: string; reminded: boolean }
    | { kind: "ADD_YOURS"; prompt: string; chainId: string | null }
    | TextData
    | DrawData
    | { kind: "STICKER"; sticker: string; scale: number }
    | {
        kind: "POLL";
        question: string | null;
        options: string[];
        answer: number | null;
        results: number[] | null;
      }
    | { kind: "QUESTION"; question: string }
    | {
        kind: "SLIDER";
        question: string | null;
        emoji: string;
        answer: number | null;
        average: number | null;
      }
    | { kind: "LINK"; url: string; text: string | null }
    | { kind: "MENTION"; account: { id: string; username: string } }
  );

export type StoryPost = {
  id: string;
  author: Account;
  caption: string | null;
  aspect: number | null;
  media: Media | null;
};
export type Story = {
  id: string;
  author: Account;
  kind: "MEDIA" | "POST";
  audience: Audience;
  aiLabel: boolean;
  state: "PROCESSING" | "PUBLISHED" | "FAILED";
  createdAt: string;
  expiresAt: string;
  active: boolean;
  media: Media | null;
  post: StoryPost | null;
  elements: StoryElement[];
  audio?: (Audio & { startMs: number }) | null;
  viewer: { seen: boolean; liked: boolean };
  viewerCount?: number;
  // Танҳо барои муаллиф: то кай таҳрир мумкин аст (R-162)
  editableUntil?: string | null;
};
export type BarAccount = Account & { ring: Ring };
type BarPage = {
  own: { ring: Ring; liveId: string | null };
  lives: (Account & { liveId: string })[]; // танҳо дар саҳифаи якум
  accounts: BarAccount[];
  nextCursor: string | null;
};
export type Highlight = { id: string; name: string; cover: Media | null };
export type HighlightStories = {
  id: string;
  accountId: string;
  name: string;
  coverStoryId?: string | null;
  stories: Story[];
};
type StoryPage = { stories: Story[]; nextCursor: string | null };
type Pages<Page> = InfiniteData<Page, string | null>;

const BAR = ["stories", "bar"];
const PENDING = ["stories", "pending"];
const ARCHIVE = ["stories", "archive"];
const HIGHLIGHTS = ["highlights"];
const FRIENDS = ["close-friends"];
const page = (path: string, cursor: string | null) =>
  cursor ? `${path}${path.includes("?") ? "&" : "?"}cursor=${cursor}` : path;
const newKey = () => ({ "idempotency-key": crypto.randomUUID() });

export const useBar = () =>
  useInfiniteQuery({
    queryKey: BAR,
    queryFn: ({ pageParam }) => api<BarPage>(page("/stories/bar", pageParam)),
    initialPageParam: null as string | null,
    getNextPageParam: (last) => last.nextCursor,
    staleTime: 0,
  });

// Stories-и нодида, ки камтар аз 3 соат доранд (R-198).
export const ENDING = ["stories", "ending"];
export const useEnding = () =>
  useQuery({
    queryKey: ENDING,
    queryFn: () => api<{ accounts: BarPage["accounts"] }>("/stories/ending"),
    staleTime: 0,
  });

// Ҳисоб байни ду саҳифаи навор ҷой иваз карда метавонад: такрораш гирифта мешавад.
export const barAccounts = (data?: Pages<BarPage>) => [
  ...new Map(
    data?.pages.flatMap((p) => p.accounts).map((a) => [a.id, a]) ?? [],
  ).values(),
];

export const usePendingStories = () =>
  useQuery({
    queryKey: PENDING,
    queryFn: () => api<{ stories: Story[] }>("/stories/pending"),
    staleTime: 0,
    refetchInterval: ({ state }) =>
      state.data?.stories.some((story) => story.state === "PROCESSING")
        ? 1500
        : false,
  });

export const useStoryArchive = () =>
  useInfiniteQuery({
    queryKey: ARCHIVE,
    queryFn: ({ pageParam }) =>
      api<StoryPage>(page("/stories/archive", pageParam)),
    initialPageParam: null as string | null,
    getNextPageParam: (last) => last.nextCursor,
    staleTime: 0,
  });

export const refreshStories = (client: QueryClient) =>
  Promise.all(
    [["stories"], HIGHLIGHTS, ["profile"]].map((queryKey) =>
      client.invalidateQueries({ queryKey }),
    ),
  );

export function useStoryLabel() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ id, aiLabel }: { id: string; aiLabel: boolean }) =>
      api(`/stories/${id}`, { method: "PATCH", body: { aiLabel } }),
    onSuccess: () => void refreshStories(client),
  });
}
export function useDeleteStory() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api(`/stories/${id}`, { method: "DELETE" }),
    onSuccess: () => void refreshStories(client),
  });
}
export function useRetryStory(mediaId?: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: () => api(`/uploads/${mediaId}/retry`, { method: "POST" }),
    onSuccess: () => client.invalidateQueries({ queryKey: PENDING }),
  });
}

// Ҳалқаи нав дар ҳамаи ҷойҳое, ки ин ҳисоб кушода аст: навор, профил, сари постҳо.
export function patchRing(client: QueryClient, accountId: string, ring: Ring) {
  const inPost = (post: Post) =>
    post.author.id === accountId
      ? { ...post, author: { ...post.author, ring } }
      : post;
  client.setQueryData<Pages<BarPage>>(
    BAR,
    (data) =>
      data && {
        ...data,
        pages: data.pages.map((p) => ({
          ...p,
          accounts: p.accounts.map((a) =>
            a.id === accountId ? { ...a, ring } : a,
          ),
        })),
      },
  );
  client.setQueriesData<Profile>({ queryKey: ["profile"] }, (profile) =>
    profile?.id === accountId ? { ...profile, ring } : profile,
  );
  client.setQueriesData<Post>(
    { queryKey: ["post"] },
    (post) => post && inPost(post),
  );
  for (const key of ["feed", "explore"])
    client.setQueriesData<Pages<{ posts: Post[] }>>(
      { queryKey: [key] },
      (data) =>
        data && {
          ...data,
          pages: data.pages.map((p) => ({ ...p, posts: p.posts.map(inPost) })),
        },
    );
}
export function ringAfter(stories: Story[]): Ring {
  if (!stories.length) return null;
  const close = (list: Story[]) =>
    list.some((story) => story.audience === "CLOSE_FRIENDS");
  const fresh = stories.filter((story) => !story.viewer.seen);
  if (fresh.length) return close(fresh) ? "CLOSE" : "NEW";
  return close(stories) ? "SEEN_CLOSE" : "SEEN";
}

export type Viewer = Account & { liked: boolean; watched: number };
export type Answer = {
  id: string;
  account: Account;
  choice: number | null;
  value: number | null;
  text: string | null;
  createdAt: string;
};
export const useViewers = (id: string) =>
  useInfiniteQuery({
    queryKey: ["story-viewers", id],
    queryFn: ({ pageParam }) =>
      api<{ viewers: Viewer[]; nextCursor: string | null }>(
        page(`/stories/${id}/viewers`, pageParam),
      ),
    initialPageParam: null as string | null,
    getNextPageParam: (last) => last.nextCursor,
    staleTime: 0,
  });
export const useAnswers = (id: string, elementId: string) =>
  useInfiniteQuery({
    queryKey: ["story-answers", elementId],
    queryFn: ({ pageParam }) =>
      api<{ answers: Answer[]; nextCursor: string | null }>(
        page(`/stories/${id}/elements/${elementId}/answers`, pageParam),
      ),
    initialPageParam: null as string | null,
    getNextPageParam: (last) => last.nextCursor,
    staleTime: 0,
  });

export const useHighlights = (accountId: string) =>
  useQuery({
    queryKey: [...HIGHLIGHTS, accountId],
    queryFn: () =>
      api<{ highlights: Highlight[] }>(`/highlights?accountId=${accountId}`),
    staleTime: 0,
  });
export const useHighlight = (id: string | undefined) =>
  useQuery({
    queryKey: [...HIGHLIGHTS, "one", id],
    queryFn: () => api<HighlightStories>(`/highlights/${id}`),
    enabled: Boolean(id),
    staleTime: 0,
    gcTime: 0,
  });
export type HighlightInput = {
  name?: string;
  storyIds?: string[];
  coverStoryId?: string | null;
};
export function useSaveHighlight(id?: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (body: HighlightInput) =>
      api(id ? `/highlights/${id}` : "/highlights", {
        method: id ? "PATCH" : "POST",
        headers: newKey(),
        body,
      }),
    onSuccess: () => client.invalidateQueries({ queryKey: HIGHLIGHTS }),
  });
}
export function useDeleteHighlight() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api(`/highlights/${id}`, { method: "DELETE" }),
    onSuccess: () => void client.invalidateQueries({ queryKey: HIGHLIGHTS }),
  });
}

type FriendsPage = { accounts: Account[]; nextCursor: string | null };
export type FriendList = "members" | "suggested";
export const useCloseFriends = (list: FriendList, q = "") =>
  useInfiniteQuery({
    queryKey: [...FRIENDS, list, q],
    queryFn: ({ pageParam }) =>
      api<FriendsPage>(
        page(
          `/close-friends?list=${list}&q=${encodeURIComponent(q)}`,
          pageParam,
        ),
      ),
    initialPageParam: null as string | null,
    getNextPageParam: (last) => last.nextCursor,
    staleTime: 0,
  });
export function useSetCloseFriend() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ id, on }: { id: string; on: boolean }) =>
      api(`/close-friends/${id}`, { method: on ? "PUT" : "DELETE" }),
    onSuccess: () => client.invalidateQueries({ queryKey: FRIENDS }),
  });
}
