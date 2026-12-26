import {
  keepPreviousData,
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { SESSION_KEY, type Session } from "@/features/auth/session";
import type { Post } from "@/features/posts/api";
import { api, type ApiError } from "@/shared/api/client";
import type { Messages } from "@/shared/i18n/messages";

export type Category = keyof Messages["business"]["categories"];
export type ContactField = "phone" | "email" | "address";
export type Business = {
  accountType: "PERSONAL" | "BUSINESS";
  visibility: "PUBLIC" | "PRIVATE";
  category: Category | null;
  phone: string | null;
  email: string | null;
  address: string | null;
  showPhone: boolean;
  showEmail: boolean;
  showAddress: boolean;
};
// Он чи бинанда дар профил мегирад: танҳо маълумоти иҷозатшуда.
export type PublicBusiness = { category: Category } & Partial<
  Record<ContactField, string>
>;

const BUSINESS_KEY = ["business"];
export const useBusiness = () =>
  useQuery<Business, ApiError>({
    queryKey: BUSINESS_KEY,
    queryFn: () => api("/business"),
    staleTime: 0,
  });

type Change = {
  method: "POST" | "PATCH" | "DELETE";
  body?: Record<string, unknown>;
};
// Гузариш, таҳрир ва бозгашт як ҷавоб доранд. Профил ва меню низ нав мешаванд.
export function useSaveBusiness() {
  const client = useQueryClient();
  return useMutation<Business, ApiError, Change>({
    mutationFn: ({ method, body }) => api("/business", { method, body }),
    async onSuccess(business) {
      const { accountType, visibility } = business;
      client.setQueryData(BUSINESS_KEY, business);
      client.setQueryData<Session>(
        SESSION_KEY,
        (session) =>
          session && {
            ...session,
            account: { ...session.account, accountType, visibility },
          },
      );
      client.removeQueries({ queryKey: ["insights"] });
      await client.invalidateQueries({ queryKey: ["profile"] });
    },
    onError(error) {
      // Дар варақаи дигар аллакай иваз шудааст.
      if (error.status === 409 || error.status === 403)
        client.invalidateQueries({ queryKey: BUSINESS_KEY });
    },
  });
}

export const PERIODS = ["day", "week", "month"] as const;
export type Period = (typeof PERIODS)[number];
export type Actions = {
  likes: number;
  comments: number;
  shares: number;
  saves: number;
};
export type Summary = Actions & {
  views: number;
  reach: number;
  engagement: number;
  profileViews: number;
  followers: { gained: number; lost: number; net: number };
};
export type PostNumbers = Actions & {
  post: Pick<
    Post,
    "id" | "kind" | "caption" | "state" | "publishedAt" | "media" | "aspect"
  >;
  views: number;
  reach: number;
  engagement: number;
  reposts: number;
  // Танҳо барои Reel
  watchedMs?: number;
  completedShare?: number;
  follows?: number;
};

export const useSummary = (period: Period) =>
  useQuery<Summary, ApiError>({
    queryKey: ["insights", "summary", period],
    queryFn: () => {
      const { timeZone } = Intl.DateTimeFormat().resolvedOptions();
      return api(
        `/insights?period=${period}&timeZone=${encodeURIComponent(timeZone)}`,
      );
    },
    staleTime: 0,
    placeholderData: keepPreviousData,
  });

export const usePostsNumbers = () =>
  useInfiniteQuery({
    queryKey: ["insights", "posts"],
    queryFn: ({ pageParam }) =>
      api<{ items: PostNumbers[]; nextCursor: string | null }>(
        `/insights/posts${pageParam ? `?cursor=${pageParam}` : ""}`,
      ),
    initialPageParam: null as string | null,
    getNextPageParam: (page) => page.nextCursor,
    staleTime: 0,
  });

export const usePostNumbers = (id: string) =>
  useQuery<PostNumbers, ApiError>({
    queryKey: ["insights", "post", id],
    queryFn: () => api(`/insights/posts/${id}`),
    staleTime: 0,
  });
