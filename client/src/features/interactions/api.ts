import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
  type InfiniteData,
  type QueryClient,
} from "@tanstack/react-query";
import { useRef } from "react";
import { refreshOwnPosts, type Post } from "@/features/posts/api";
import { api, endSession, type ApiError } from "@/shared/api/client";
import { errorText } from "@/shared/i18n/errorText";
import { useT } from "@/shared/i18n/LocaleProvider";
import { showToast } from "@/shared/ui/toast";
import { setHidden } from "./hiddenStore";
import { patchLike, patchPost } from "./patchPost";
import { flip } from "./switches";

export type Account = {
  id: string;
  username: string;
  displayName: string | null;
  avatarMediaId: string | null;
};
// pending, hidden (Hidden Words) ва pendingReplyCount танҳо ба муаллифи пост меоянд.
export type Comment = {
  id: string;
  postId: string;
  parentId: string | null;
  author: Account;
  body: string;
  sticker: string | null;
  createdAt: string;
  edited?: boolean;
  pinned: boolean;
  likeCount: number;
  liked: boolean;
  replyCount: number;
  canDelete: boolean;
  pending?: boolean;
  hidden?: boolean;
  pendingReplyCount?: number;
};
type CommentPage = {
  pinned?: Comment[];
  comments: Comment[];
  nextCursor: string | null;
};
type Pages<Page> = InfiniteData<Page, string | null>;

export function useFail() {
  const t = useT();
  return (error: ApiError) => {
    if (error.code === "UNAUTHENTICATED") endSession();
    else showToast(errorText(t, error), "error");
  };
}

export function useLikePost(post: Post) {
  const client = useQueryClient();
  const onError = useFail();
  const { id, viewer } = post;
  return () =>
    flip(`post:${id}`, viewer.liked, {
      send: async (on) => {
        await api("/likes", {
          method: on ? "POST" : "DELETE",
          body: { postId: id },
        });
        // Рӯйхати кушодаи лайкҳо метавонад пеш аз ин дархост хонда шуда бошад.
        void client.invalidateQueries({ queryKey: ["likers", id] });
      },
      show: (on, step) => patchLike(client, id, on, step),
      onError,
    });
}

export function useSavePost({ id, viewer }: Post) {
  const client = useQueryClient();
  const onError = useFail();
  return () =>
    flip(`save:${id}`, viewer.saved, {
      send: (on) =>
        on
          ? api("/saves", { method: "POST", body: { postId: id } })
          : api(`/saves/${id}`, { method: "DELETE" }),
      show: (saved) =>
        patchPost(client, id, (post) => ({
          ...post,
          viewer: { ...post.viewer, saved },
        })),
      onError,
    });
}

const setRepost = (
  client: QueryClient,
  id: string,
  reposted: boolean,
  repostCount: (post: Post) => number,
) =>
  patchPost(client, id, (post) => ({
    ...post,
    repostCount: repostCount(post),
    viewer: { ...post.viewer, reposted },
  }));

// Хатои он дар равзана, назди ёддошт, нишон дода мешавад.
export function useRepost(id: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (note: string) =>
      api<{ repostCount: number }>("/reposts", {
        method: "POST",
        body: { postId: id, note },
      }),
    onSuccess: ({ repostCount }) =>
      setRepost(client, id, true, () => repostCount),
  });
}

export function useCancelRepost(id: string) {
  const client = useQueryClient();
  const onError = useFail();
  return useMutation({
    mutationFn: () => api(`/reposts/${id}`, { method: "DELETE" }),
    onSuccess: () =>
      setRepost(client, id, false, (post) => post.repostCount - 1),
    onError,
  });
}

// Рӯйхатҳо дар хотира намемонанд: баъди гум шудани ҳуқуқ набояд боз намоён шаванд.
const fresh = {
  initialPageParam: null as string | null,
  getNextPageParam: (page: { nextCursor: string | null }) => page.nextCursor,
  staleTime: 0,
  gcTime: 0,
};
const after = (cursor: string | null) => (cursor ? `cursor=${cursor}` : "");

export type Collection = {
  id: string;
  name: string;
  count: number;
  hasPost?: boolean;
  canRemove?: boolean; // иловаи худам, ё маҷмуаи худам
  owner: Account;
  role: "OWNER" | "MEMBER" | "INVITED";
  memberCount: number;
};
export type SavedItem = {
  postId: string;
  savedAt: string;
  canRemove: boolean;
  post: Post | null;
  // Танҳо захираи худам ёддошт дорад (R-190)
  saved: boolean;
  note: string | null;
  remindAt: string | null;
};
type SavedPage = {
  items: SavedItem[];
  nextCursor: string | null;
};
const SAVES = ["saves"];
const COLLECTIONS = ["collections"];

export const useSaves = (collectionId?: string, q = "") =>
  useInfiniteQuery({
    queryKey: [...SAVES, collectionId, q],
    queryFn: ({ pageParam }) =>
      api<SavedPage>(
        `/saves?${collectionId ? `collectionId=${collectionId}&` : ""}${q ? `q=${encodeURIComponent(q)}&` : ""}${after(pageParam)}`,
      ),
    ...fresh,
  });

export const useArchive = () =>
  useInfiniteQuery({
    queryKey: ["archive"],
    queryFn: ({ pageParam }) =>
      api<{ posts: Post[]; nextCursor: string | null }>(
        `/posts/archived?${after(pageParam)}`,
      ),
    ...fresh,
  });

export const useCollections = (postId = "") =>
  useQuery({
    queryKey: [...COLLECTIONS, postId],
    queryFn: () =>
      api<{ collections: Collection[] }>(`/collections?postId=${postId}`),
    staleTime: 0,
  });

// Ҳар тағйири маҷмуа ва захира дар саҳифаи Saved.
export function useCollectionAction<Input, Result = unknown>(
  run: (input: Input) => Promise<Result>,
  onError?: (error: ApiError) => void,
) {
  const client = useQueryClient();
  return useMutation<Result, ApiError, Input>({
    mutationFn: run,
    onSuccess: () =>
      Promise.all(
        [SAVES, COLLECTIONS].map((queryKey) =>
          client.invalidateQueries({ queryKey }),
        ),
      ),
    onError,
  });
}

export const useAbout = (accountId: string) =>
  useQuery({
    queryKey: ["about", accountId],
    queryFn: () =>
      api<{
        username: string;
        displayName: string | null;
        avatarMediaId: string | null;
        joined: string;
      }>(`/accounts/${accountId}/about`),
  });

export const useReport = (
  kind: "POST" | "COMMENT" | "MESSAGE",
  targetId: string,
) =>
  useMutation({
    mutationFn: (reason: string) =>
      api("/reports", { method: "POST", body: { kind, targetId, reason } }),
    onError: useFail(),
  });

export const useHidePost = (id: string) =>
  useMutation({
    mutationFn: (hidden: boolean) =>
      api(`/hidden-posts/${id}`, { method: hidden ? "PUT" : "DELETE" }),
    onSuccess: (_, hidden) => setHidden(id, hidden),
    onError: useFail(),
  });

export function useArchivePost(id: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (archived: boolean) =>
      api<Post>(`/posts/${id}/${archived ? "archive" : "restore"}`, {
        method: "POST",
      }),
    onSuccess(saved) {
      patchPost(client, id, () => saved);
      return refreshOwnPosts(client);
    },
    onError: useFail(),
  });
}

export const useLikers = (postId: string) =>
  useInfiniteQuery({
    queryKey: ["likers", postId],
    queryFn: ({ pageParam }) =>
      api<{ accounts: Account[]; nextCursor: string | null }>(
        `/likes?postId=${postId}&${after(pageParam)}`,
      ),
    ...fresh,
  });

export const useComments = (postId: string) =>
  useInfiniteQuery({
    queryKey: ["comments", postId, "list"],
    queryFn: ({ pageParam }) =>
      api<CommentPage>(`/comments?postId=${postId}&${after(pageParam)}`),
    ...fresh,
  });

export const useReplies = (comment: Comment, enabled: boolean) =>
  useInfiniteQuery({
    queryKey: ["comments", comment.postId, comment.id],
    queryFn: ({ pageParam }) =>
      api<CommentPage>(`/comments/${comment.id}/replies?${after(pageParam)}`),
    enabled,
    ...fresh,
  });

const patchComment = (client: QueryClient, comment: Comment, change: Comment) =>
  client.setQueriesData<Pages<CommentPage>>(
    { queryKey: ["comments", comment.postId] },
    (data) =>
      data && {
        ...data,
        pages: data.pages.map((page) => {
          const map = (list: Comment[]) =>
            list.map((one) =>
              one.id === comment.id
                ? { ...one, liked: change.liked, likeCount: change.likeCount }
                : one,
            );
          return {
            ...page,
            comments: map(page.comments),
            ...(page.pinned && { pinned: map(page.pinned) }),
          };
        }),
      },
  );

export function useLikeComment(comment: Comment) {
  const client = useQueryClient();
  const onError = useFail();
  const latest = useRef(comment);
  latest.current = comment;
  return () =>
    flip(`comment:${comment.id}`, comment.liked, {
      send: (on) =>
        api(`/comments/${comment.id}/like`, { method: on ? "PUT" : "DELETE" }),
      show: (on, step) =>
        patchComment(client, comment, {
          ...latest.current,
          liked: on,
          likeCount: latest.current.likeCount + step,
        }),
      onError,
    });
}

// Рӯйхат ва шумора аз сервер: шарҳ бо ҷавобҳояш нест мешавад, шарҳи дар интизорӣ ҳисоб намешавад.
async function refreshComments(client: QueryClient, postId: string) {
  await Promise.all([
    client.invalidateQueries({ queryKey: ["comments", postId] }),
    api<Post>(`/posts/${postId}`)
      .then(({ commentCount, commentsOff }) =>
        patchPost(client, postId, (post) => ({
          ...post,
          commentCount,
          commentsOff,
        })),
      )
      // Амал иҷро шуд. Шумора бо навсозии навбатӣ меояд.
      .catch(() => {}),
  ]);
}

// Такрори ҳамон матн ҳамон калидро мебарад: ҷавоби гумшуда шарҳи дуюм намесозад.
export function useSendComment(postId: string) {
  const client = useQueryClient();
  const last = useRef({ text: "", key: "" });
  return useMutation({
    mutationFn: (input: {
      body: string;
      sticker?: string;
      parentId?: string;
    }) => {
      const text = JSON.stringify(input);
      if (last.current.text !== text)
        last.current = { text, key: crypto.randomUUID() };
      return api<Comment>("/comments", {
        method: "POST",
        body: { postId, ...input },
        headers: { "idempotency-key": last.current.key },
      });
    },
    onSuccess() {
      last.current = { text: "", key: "" };
      return refreshComments(client, postId);
    },
  });
}

function useCommentAction<Input>(
  { id, postId }: Comment,
  options: (input: Input) => { method: string; body?: unknown },
) {
  const client = useQueryClient();
  const onError = useFail();
  return useMutation({
    mutationFn: (input: Input) => api(`/comments/${id}`, options(input)),
    onSuccess: () => refreshComments(client, postId),
    onError,
  });
}
export const useDeleteComment = (comment: Comment) =>
  useCommentAction<void>(comment, () => ({ method: "DELETE" }));
export const useManageComment = (comment: Comment) =>
  useCommentAction<{ pinned: boolean } | { approved: true } | { body: string }>(
    comment,
    (body) => ({ method: "PATCH", body }),
  );

export function usePostSettings(id: string) {
  const client = useQueryClient();
  const onError = useFail();
  return useMutation({
    mutationFn: (body: { likesHidden: boolean } | { commentsOff: boolean }) =>
      api<Post>(`/posts/${id}`, { method: "PATCH", body }),
    onSuccess(saved) {
      patchPost(client, id, () => saved);
      return client.invalidateQueries({ queryKey: ["comments", id] });
    },
    onError,
  });
}
