"use client";

import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import type { Audio, Media, Post } from "@/features/posts/api";
import type { ContentItem, Person } from "@/features/profile/useProfile";
import { api } from "@/shared/api/client";
import { errorText } from "@/shared/i18n/errorText";
import { useT } from "@/shared/i18n/LocaleProvider";
import { showToast } from "@/shared/ui/toast";

export const TYPES = [
  "top",
  "accounts",
  "posts",
  "reels",
  "tags",
  "places",
  "audio",
] as const;
export type SearchType = (typeof TYPES)[number];
export const isType = (value: string | null): value is SearchType =>
  TYPES.includes(value as SearchType);

export type FoundPerson = Person & {
  followerCount: number;
  mutualCount: number;
  mutuals: string[];
};
export type FoundTag = { tag: string; postCount: number };
type SearchPage = {
  accounts?: FoundPerson[];
  posts?: Post[];
  tags?: FoundTag[];
  places?: { name: string; postCount: number }[];
  audio?: Audio[];
  nextCursor: string | null;
};

const withCursor = (path: string, cursor: string | null) =>
  cursor ? `${path}${path.includes("?") ? "&" : "?"}cursor=${cursor}` : path;

// Ҳар матн ва филтр калиди худро дорад, пас ҷавоби деромада натиҷаи навро иваз намекунад (R-053).
export const useSearch = (q: string, type: SearchType) =>
  useInfiniteQuery({
    queryKey: ["search", type, q],
    queryFn: ({ pageParam }) =>
      api<SearchPage>(
        withCursor(
          `/search?q=${encodeURIComponent(q)}&type=${type}`,
          pageParam,
        ),
      ),
    initialPageParam: null as string | null,
    getNextPageParam: (page) => page.nextCursor,
    enabled: q !== "",
    staleTime: 0,
  });

type TagPage = {
  tag: string;
  postCount: number;
  posts: Post[];
  nextCursor: string | null;
};
export const useTag = (tag: string) =>
  useInfiniteQuery({
    queryKey: ["tag", tag],
    queryFn: ({ pageParam }) =>
      api<TagPage>(
        withCursor(`/search/tags/${encodeURIComponent(tag)}`, pageParam),
      ),
    initialPageParam: null as string | null,
    getNextPageParam: (page) => page.nextCursor,
    staleTime: 0,
  });

// Рӯйхат дар вақти варақзанӣ метавонад иваз шавад: як сатр ду бор нишон дода намешавад.
export const unique = <T>(rows: T[], key: (row: T) => string) => [
  ...new Map(rows.map((row) => [key(row), row])).values(),
];

export const toItem = (post: Post): ContentItem => ({
  id: post.id,
  kind: "posts",
  isReel: post.kind === "REEL",
  createdAt: post.createdAt,
  pinned: false,
  caption: post.caption,
  media: post.media,
});

export type HistoryItem = { id: string } & (
  | {
      kind: "ACCOUNT";
      account: {
        id: string;
        username: string;
        displayName: string | null;
        avatarMediaId: string | null;
      };
    }
  | {
      kind: "POST";
      post: {
        id: string;
        caption: string | null;
        username: string;
        media: Media | null;
      };
    }
  | ({ kind: "TAG" } & FoundTag)
);
const HISTORY = ["search-history"];

export const useHistory = () =>
  useQuery({
    queryKey: HISTORY,
    queryFn: () => api<{ history: HistoryItem[] }>("/search/history"),
    staleTime: 0,
  });

// Натиҷаи кушодашуда. Хатои таърих ба кушодани натиҷа халал намерасонад.
export function useRemember() {
  const client = useQueryClient();
  const { mutate } = useMutation({
    mutationFn: (body: { kind: HistoryItem["kind"]; target: string }) =>
      api("/search/history", { method: "POST", body }),
    onSuccess: () => client.invalidateQueries({ queryKey: HISTORY }),
  });
  return (kind: HistoryItem["kind"], target: string) =>
    mutate({ kind, target });
}

// id: як сатр, бе он ҳама.
export function useForget() {
  const t = useT();
  const client = useQueryClient();
  return useMutation({
    mutationFn: (id?: string) =>
      api(`/search/history${id ? `/${id}` : ""}`, { method: "DELETE" }),
    onSuccess: (_, id) =>
      client.setQueryData<{ history: HistoryItem[] }>(
        HISTORY,
        (data) =>
          data && {
            history: id ? data.history.filter((row) => row.id !== id) : [],
          },
      ),
    onError: (error) => showToast(errorText(t, error), "error"),
  });
}
