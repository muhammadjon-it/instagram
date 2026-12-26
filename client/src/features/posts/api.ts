import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
  type InfiniteData,
  type QueryClient,
} from "@tanstack/react-query";
import { useRef } from "react";
import { SESSION_KEY, type Session } from "@/features/auth/session";
import type { FollowStatus } from "@/features/profile/useProfile";
import type { Ring } from "@/features/stories/api";
import { api, toError, type ApiError } from "@/shared/api/client";
import type { Topic } from "@/shared/i18n/topics";

export type Media = {
  id: string;
  state: string;
  url: string;
  mimeType: string;
  width: number | null;
  height: number | null;
  durationMs: number | null;
  poster?: string; // Cover-и Reel
};
export type Audio = {
  id: string;
  kind: "ORIGINAL" | "UPLOAD";
  title: string | null; // null: садои аслии Reel
  owner: {
    id: string;
    username: string;
    displayName: string | null;
    avatarMediaId: string | null;
  };
  durationMs: number;
  url: string;
};
// Он чи танҳо Reel дорад (сервер: services/reelExtras.js).
export type ReelInfo = {
  inFeed: boolean;
  allowDownload: boolean;
  allowRemix: boolean;
  canDownload: boolean;
  canRemix: boolean;
  remixOf: { id: string; author: { id: string; username: string } } | null;
  audio: Audio | null;
  audioLost: boolean;
  topics: Topic[];
  preference: "INTERESTED" | "NOT_INTERESTED" | null;
};
export type Post = {
  id: string;
  kind: "POST" | "REEL";
  reel?: ReelInfo;
  authorId: string;
  author: {
    id: string;
    username: string;
    displayName: string | null;
    avatarMediaId: string | null;
    ring?: Ring; // ҳалқаи Story
    followStatus?: FollowStatus; // танҳо дар Reel
  };
  state: "DRAFT" | "PROCESSING" | "PUBLISHED" | "FAILED" | "ARCHIVED";
  caption: string | null;
  aspect: number | null;
  createdAt: string;
  publishedAt: string | null;
  media: Media[];
  // null: муаллиф шумораро пинҳон кардааст ё шарҳҳо хомӯшанд
  likeCount: number | null;
  commentCount: number | null;
  repostCount: number;
  shareCount: number;
  likesHidden: boolean;
  commentsOff: boolean;
  canRepost: boolean;
  pinned: boolean;
  viewer: { liked: boolean; saved: boolean; reposted: boolean };
  // Танҳо дар лента: пости тавсияшуда ва ҳолати обуна ба муаллифаш (012).
  suggested?: boolean;
  followStatus?: FollowStatus;
};
// Reel дар плеери худ кушода мешавад.
export const postPath = ({ id, kind }: Pick<Post, "id" | "kind">) =>
  kind === "REEL" ? `/reels/${id}` : `/p/${id}`;

type FeedPage = {
  posts: Post[];
  nextCursor: string | null;
  topCursor: string | null;
};

const FEED = ["feed"];
const PENDING = ["posts-pending"];
const readFeed = (cursor: string | null) =>
  api<FeedPage>(`/feed${cursor ? `?cursor=${cursor}` : ""}`);

// Лента худкор аз нав пурсида намешавад, вагарна матн зери чашми хонанда меҷаҳад.
export const useFeed = () =>
  useInfiniteQuery({
    queryKey: FEED,
    queryFn: ({ pageParam }) => readFeed(pageParam),
    initialPageParam: null as string | null,
    getNextPageParam: (page) => page.nextCursor,
    staleTime: Infinity,
    gcTime: 30 * 60_000,
    refetchOnReconnect: false,
    refetchOnWindowFocus: false,
  });

// Обунаи нав постҳои муаллифро аз тавсияҳо ба обунаҳо мегузаронад: такрораш гирифта мешавад.
export const feedPosts = (data?: InfiniteData<FeedPage>) =>
  data && [
    ...new Map(
      data.pages.flatMap((page) => page.posts).map((post) => [post.id, post]),
    ).values(),
  ];

// Саҳифаи аввалро меорад ва танҳо баъди муваффақият ба ҷойи лентаи кӯҳна мегузорад.
export async function reloadFeed(client: QueryClient) {
  await client.cancelQueries({ queryKey: FEED });
  const page = await readFeed(null);
  client.setQueryData<InfiniteData<FeedPage, string | null>>(FEED, {
    pages: [page],
    pageParams: [null],
  });
  client.resetQueries({ queryKey: ["feed-new"] });
}

export const useHasNew = (topCursor: string | null | undefined) =>
  useQuery({
    queryKey: ["feed-new", topCursor],
    queryFn: () =>
      api<{ hasNew: boolean }>(`/feed/new?after=${topCursor ?? ""}`),
    enabled: topCursor !== undefined,
    staleTime: 0,
    refetchInterval: ({ state }) => (state.data?.hasNew ? false : 30_000),
  }).data?.hasNew ?? false;

const whileProcessing = (busy?: boolean) => (busy ? 2000 : false);

async function readPost(id: string) {
  const post = await api<Post>(`/posts/${encodeURIComponent(id)}`);
  // /posts/pending рӯйхат аст, на пост.
  if (!post.media) throw toError(403);
  return post;
}

// Дар хотира намемонад: баъди қатъи обуна ё Block матни пӯшида набояд боз намоён шавад.
export const usePost = (id: string) =>
  useQuery({
    queryKey: ["post", id],
    queryFn: () => readPost(id),
    staleTime: 0,
    gcTime: 0,
    refetchInterval: ({ state }) =>
      whileProcessing(state.data?.state === "PROCESSING"),
  });

export const usePending = () =>
  useQuery({
    queryKey: PENDING,
    queryFn: () => api<{ posts: Post[] }>("/posts/pending"),
    staleTime: 0,
    refetchInterval: ({ state }) =>
      whileProcessing(state.data?.posts.some((p) => p.state === "PROCESSING")),
  });

// Навори ҳолат, шабакаи профил ва шумораи нашрҳо.
export const refreshOwnPosts = (client: QueryClient) =>
  Promise.all(
    [PENDING, ["profile-content"], ["profile"]].map((queryKey) =>
      client.invalidateQueries({ queryKey }),
    ),
  );

export function useEditPost(id: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (caption: string) =>
      api<Post>(`/posts/${id}`, { method: "PATCH", body: { caption } }),
    onSuccess(post) {
      client.setQueryData(["post", id], post);
      return refreshOwnPosts(client);
    },
  });
}

export function useDeletePost(id: string) {
  const client = useQueryClient();
  const accountId = useRef(
    client.getQueryData<Session>(SESSION_KEY)?.account.id,
  );
  return useMutation({
    mutationFn: () =>
      api(`/posts/${id}`, { method: "DELETE" }).catch(async (error) => {
        // Агар пост дигар кушода нашавад, ҷавоби аввал гум шуда буд ва он аллакай нест.
        if (error.status !== 403) throw error;
        // Дар табаи дигар ба ҳисоби дигар даромада бошанд, 403 маънои «нест шуд»-ро надорад.
        const { account } = await api<Session>("/auth/me");
        if (account.id !== accountId.current) throw error;
        const reason = await readPost(id).catch((e: ApiError) => e);
        if (!("status" in reason) || reason.status !== 403) throw error;
      }),
    onSuccess: () => refreshOwnPosts(client),
  });
}

export function useRetryPost(id: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: () => api<Post>(`/posts/${id}/retry`, { method: "POST" }),
    onSuccess(post) {
      client.setQueryData(["post", id], post);
      return client.invalidateQueries({ queryKey: PENDING });
    },
  });
}
