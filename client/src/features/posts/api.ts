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
import { dropPosts, patchPost } from "@/features/interactions/patchPost";
import type { Audience, Collaborator } from "./options/values";
import type { FollowStatus } from "@/features/profile/useProfile";
import type { Ring } from "@/features/stories/api";
import { api, toError, type ApiError } from "@/shared/api/client";
import type { Topic } from "@/shared/i18n/topics";

// Қисми намоёни муқова дар тӯр, бо фоиз (R-194)
export type Grid = { x: number; y: number };
export type Media = {
  id: string;
  state: string;
  url: string;
  mimeType: string;
  width: number | null;
  height: number | null;
  durationMs: number | null;
  poster?: string; // Cover-и Reel ё кадри аввали видео
  alt?: string | null; // тавсифи акс (R-144)
  text?: string | null; // матни слайд ба ҷойи тавсиф (R-192)
};
export type Audio = {
  id: string;
  kind: "ORIGINAL" | "UPLOAD" | "LIBRARY";
  title: string | null; // null: садои аслии Reel
  // null: оҳанги китобхонаи лоиҳа
  owner: {
    id: string;
    username: string;
    displayName: string | null;
    avatarMediaId: string | null;
  } | null;
  durationMs: number;
  url: string;
};
// Он чи танҳо Reel дорад (сервер: services/reelExtras.js).
export type ReelInfo = {
  inFeed: boolean;
  allowDownload: boolean;
  allowRemix: boolean;
  allowTemplate: boolean;
  canTemplate: boolean;
  hasSubtitles: boolean;
  // Омори Reel-и санҷишӣ, танҳо ба муаллиф
  trial: { views: number; people: number; averageMs: number } | null;
  canDownload: boolean;
  canRemix: boolean;
  remixOf: { id: string; author: { id: string; username: string } } | null;
  audio: Audio | null;
  audioLost: boolean;
  topics: Topic[];
  preference: "INTERESTED" | "NOT_INTERESTED" | null;
};
export type TaggedPerson = {
  accountId: string;
  username: string;
  mediaId: string | null;
  x: number | null;
  y: number | null;
  // Танҳо дар қайди худам (R-156)
  approved?: boolean;
  onGrid?: boolean;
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
    verified?: boolean;
    followStatus: FollowStatus;
  };
  state:
    "DRAFT" | "PROCESSING" | "SCHEDULED" | "PUBLISHED" | "FAILED" | "ARCHIVED";
  caption: string | null;
  place?: string | null;
  topics?: string[];
  people?: TaggedPerson[];
  audio?: (Audio & { startMs: number }) | null;
  translatable?: boolean;
  aspect: number | null;
  grid?: Grid | null;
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
  commentAudience: Audience;
  canComment: boolean;
  aiLabel: boolean;
  soundOff: boolean; // садои видео хомӯш карда шудааст
  collaborators: Collaborator[];
  // Танҳо барои муаллиф
  publishAt?: string | null;
  repostsOff?: boolean;
  audioChange?: "PENDING" | "FAILED" | null;
  canRepost: boolean;
  pinned: boolean;
  viewer: {
    liked: boolean;
    saved: boolean;
    reposted: boolean;
    repostNote: string | null;
  };
  // Танҳо дар For You: бознашри охирини обунаҳо (R-033)
  repostedBy?: { username: string; note: string | null; count: number } | null;
};
// Reel дар плеери худ кушода мешавад.
export const postPath = ({ id, kind }: Pick<Post, "id" | "kind">) =>
  kind === "REEL" ? `/reels/${id}` : `/p/${id}`;

type FeedPage = {
  posts: Post[];
  nextCursor: string | null;
  topCursor: string | null;
};

export type Variant = "for-you" | "following" | "favorites";
const PENDING = ["posts-pending"];
const readFeed = (variant: Variant, cursor: string | null) =>
  api<FeedPage>(`/feed?variant=${variant}${cursor ? `&cursor=${cursor}` : ""}`);
// Рӯйхати тавсия баъди бозоғозии сервер аз нав сохта мешавад: такрорҳо ин ҷо мераванд (ADR-0040).
export const uniquePosts = <Item extends Post>(pages: { posts: Item[] }[]) => [
  ...new Map(
    pages.flatMap((page) => page.posts).map((post) => [post.id, post]),
  ).values(),
];

// Лента худкор аз нав пурсида намешавад, вагарна матн зери чашми хонанда меҷаҳад.
export const useFeed = (variant: Variant) =>
  useInfiniteQuery({
    queryKey: ["feed", variant],
    queryFn: ({ pageParam }) => readFeed(variant, pageParam),
    initialPageParam: null as string | null,
    getNextPageParam: (page) => page.nextCursor,
    staleTime: Infinity,
    gcTime: 30 * 60_000,
    refetchOnReconnect: false,
    refetchOnWindowFocus: false,
  });

// Саҳифаи аввалро меорад ва танҳо баъди муваффақият ба ҷойи лентаи кӯҳна мегузорад.
export async function reloadFeed(client: QueryClient, variant: Variant) {
  const queryKey = ["feed", variant];
  await client.cancelQueries({ queryKey });
  const page = await readFeed(variant, null);
  client.setQueryData<InfiniteData<FeedPage, string | null>>(queryKey, {
    pages: [page],
    pageParams: [null],
  });
  client.resetQueries({ queryKey: ["feed-new", variant] });
}

export const useHasNew = (
  variant: Variant,
  topCursor: string | null | undefined,
) =>
  useQuery({
    queryKey: ["feed-new", variant, topCursor],
    queryFn: () =>
      api<{ hasNew: boolean }>(
        `/feed/new?variant=${variant}&after=${topCursor ?? ""}`,
      ),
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
      whileProcessing(
        state.data?.state === "PROCESSING" ||
          state.data?.audioChange === "PENDING",
      ),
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
      patchPost(client, id, (old) => ({ ...old, ...post }));
      return refreshOwnPosts(client);
    },
  });
}

const SCHEDULED = ["posts-scheduled"];
export const useScheduledPosts = () =>
  useQuery({
    queryKey: SCHEDULED,
    queryFn: () => api<{ posts: Post[] }>("/posts/scheduled"),
    staleTime: 0,
  });

// Интихобҳои муаллиф баъди нашр (018).
export function useEditOptions(id: string) {
  const client = useQueryClient();
  return useMutation<Post, ApiError, Record<string, unknown>>({
    mutationFn: (body) => api<Post>(`/posts/${id}`, { method: "PATCH", body }),
    onSuccess(post) {
      patchPost(client, id, () => post);
      client.invalidateQueries({ queryKey: SCHEDULED });
      return client.invalidateQueries({ queryKey: ["comments", id] });
    },
  });
}

export function usePublishNow(id: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: () => api<Post>(`/posts/${id}/publish`, { method: "POST" }),
    onSuccess(post) {
      patchPost(client, id, () => post);
      client.invalidateQueries({ queryKey: SCHEDULED });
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
    onSuccess() {
      dropPosts(client, (post) => post.id === id);
      client.invalidateQueries({ queryKey: SCHEDULED });
      return refreshOwnPosts(client);
    },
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
