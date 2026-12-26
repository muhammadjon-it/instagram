import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
  type InfiniteData,
  type QueryClient,
} from "@tanstack/react-query";
import { useFail, type Account } from "@/features/interactions/api";
import { setHidden, setRefused } from "@/features/interactions/hiddenStore";
import type { Post } from "@/features/posts/api";
import type { FollowStatus } from "@/features/profile/useProfile";
import { setNote, useReels } from "@/features/reels/store";
import { api, type ApiError } from "@/shared/api/client";
import { TOPICS } from "@/shared/i18n/topics";

export const FILTERS = ["for-you", "trending", "reels", ...TOPICS] as const;
export type Filter = (typeof FILTERS)[number];
export const pickFilter = (value: string | null): Filter =>
  FILTERS.find((filter) => filter === value) ?? "for-you";

const after = (cursor: string | null) => (cursor ? `cursor=${cursor}` : "");
const pages = {
  initialPageParam: null as string | null,
  getNextPageParam: (page: { nextCursor: string | null }) => page.nextCursor,
};
// Рӯйхат зери чашми хонанда худкор иваз намешавад ва барои бозгашт мемонад.
const kept = {
  staleTime: Infinity,
  gcTime: 30 * 60_000,
  refetchOnReconnect: false,
  refetchOnWindowFocus: false,
};

export type ExplorePost = Post & { large: boolean };
export const useExplore = (filter: Filter) =>
  useInfiniteQuery({
    queryKey: ["explore", filter],
    queryFn: ({ pageParam }) =>
      api<{ posts: ExplorePost[]; nextCursor: string | null }>(
        `/explore?filter=${filter}&${after(pageParam)}`,
      ),
    ...pages,
    ...kept,
  });

// ---- Ҳисобҳои тавсияшуда
export type Suggestion = Account & {
  followStatus: FollowStatus;
  reason: {
    kind: "MUTUAL" | "FOLLOWS_YOU" | "FOR_YOU";
    usernames: string[];
    count: number;
  };
};
export const useSuggestions = () =>
  useInfiniteQuery({
    queryKey: ["suggestions"],
    queryFn: ({ pageParam }) =>
      api<{ accounts: Suggestion[]; nextCursor: string | null }>(
        `/recommendations/accounts?${after(pageParam)}`,
      ),
    ...pages,
    ...kept,
  });
export const useSuggest = () =>
  useMutation({
    mutationFn: ({ id, on }: { id: string; on: boolean }) =>
      api(`/profiles/${id}/suggestions`, { method: on ? "PUT" : "DELETE" }),
    onSuccess: (_, { id, on }) => setRefused(id, !on),
    onError: useFail(),
  });

// ---- Favorites
export type FavoriteList = "members" | "suggested";
export const useFavorites = (list: FavoriteList, q = "") =>
  useInfiniteQuery({
    queryKey: ["favorites", list, q],
    queryFn: ({ pageParam }) =>
      api<{ accounts: Account[]; nextCursor: string | null }>(
        `/favorites?list=${list}&q=${encodeURIComponent(q)}&${after(pageParam)}`,
      ),
    ...pages,
    staleTime: 0,
  });
export function useSetFavorite() {
  const client = useQueryClient();
  return useMutation<unknown, ApiError, { id: string; on: boolean }>({
    mutationFn: ({ id, on }) =>
      api(`/favorites/${id}`, { method: on ? "PUT" : "DELETE" }),
    onSuccess() {
      client.resetQueries({ queryKey: ["feed", "favorites"] });
      client.invalidateQueries({ queryKey: ["profile"] });
      return client.invalidateQueries({ queryKey: ["favorites"] });
    },
  });
}

// ---- Танзими мундариҷа
export type TasteList = "interested" | "not-interested" | "hidden" | "accounts";
export type TasteItem = { id: string; post?: Post | null; account?: Account };
type TastePage = { items: TasteItem[]; nextCursor: string | null };
export const useTasteList = (list: TasteList) =>
  useInfiniteQuery({
    queryKey: ["taste", list],
    queryFn: ({ pageParam }) =>
      api<TastePage>(
        `/recommendations/preferences?list=${list}&${after(pageParam)}`,
      ),
    ...pages,
    staleTime: 0,
  });
// Бекор кардани як сатр. Паёми он дар лентаи кушода низ меравад.
export function useForget(list: TasteList) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      list === "accounts"
        ? api(`/profiles/${id}/suggestions`, { method: "PUT" })
        : list === "hidden"
          ? api(`/hidden-posts/${id}`, { method: "DELETE" })
          : api(`/posts/${id}/preference`, { method: "DELETE" }),
    onSuccess(_, id) {
      if (list === "accounts") setRefused(id, false);
      else if (list === "hidden") setHidden(id, false);
      else setNote(id);
      client.setQueryData<InfiniteData<TastePage, string | null>>(
        ["taste", list],
        (data) =>
          data && {
            ...data,
            pages: data.pages.map((page) => ({
              ...page,
              items: page.items.filter((item) => item.id !== id),
            })),
          },
      );
    },
    onError: useFail(),
  });
}

// Ҳамаи рӯйхатҳои тавсия аз нав пурсида мешаванд.
export const refreshRecommended = (client: QueryClient) =>
  Promise.all(
    [["feed"], ["explore"], ["reels"], ["suggestions"]].map((queryKey) =>
      client.resetQueries({ queryKey }),
    ),
  );
export function useReset() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: () => api("/recommendations/reset", { method: "POST" }),
    onSuccess() {
      useReels.setState({ notes: {} });
      return refreshRecommended(client);
    },
    onError: useFail(),
  });
}

type Words = { words: { id: string; word: string }[] };
const WORDS = ["hidden-words"];
export const useWords = () =>
  useQuery({
    queryKey: WORDS,
    queryFn: () => api<Words>("/hidden-words"),
    staleTime: 0,
  });
export function useChangeWords() {
  const client = useQueryClient();
  return useMutation<Words, ApiError, { add: string[] } | { remove: string }>({
    mutationFn: (change) =>
      "add" in change
        ? api("/hidden-words", { method: "POST", body: { words: change.add } })
        : api(`/hidden-words/${change.remove}`, { method: "DELETE" }),
    onSuccess(words) {
      client.setQueryData(WORDS, words);
      client.invalidateQueries({ queryKey: ["direct"] });
    },
  });
}
