"use client";

import {
  keepPreviousData,
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
  type InfiniteData,
  type QueryClient,
} from "@tanstack/react-query";
import { SESSION_KEY } from "@/features/auth/session";
import { patchFollow } from "@/features/interactions/patchPost";
import type { Ring } from "@/features/stories/api";
import { api, type ApiError } from "@/shared/api/client";
import { errorText } from "@/shared/i18n/errorText";
import { useT } from "@/shared/i18n/LocaleProvider";
import { showToast } from "@/shared/ui/toast";

export type FollowStatus = "PENDING" | "ACCEPTED" | null;
export type Restriction = {
  blocked: boolean;
  restricted: boolean;
  mutedPosts: boolean;
  mutedStories: boolean;
};
export type Profile = {
  id: string;
  username: string;
  accountType: "PERSONAL" | "BUSINESS";
  visibility: "PUBLIC" | "PRIVATE";
  displayName: string | null;
  bio: string | null;
  avatarMediaId: string | null;
  ring?: Ring; // ҳалқаи Story
  links: string[];
  isOwner: boolean;
  canView: boolean;
  followStatus: FollowStatus;
  followsMe: boolean;
  restriction: Restriction;
  // null: ин ҳисобро худи бинанда бастааст
  counts: { posts: number; followers: number; following: number } | null;
  requestCount?: number;
};
export type Person = {
  id: string;
  username: string;
  displayName: string | null;
  avatarMediaId: string | null;
  isMe: boolean;
  followStatus: FollowStatus;
};
export type ContentKind = "posts" | "reels";
export type ContentItem = {
  id: string;
  kind: ContentKind;
  createdAt: string;
  pinned: boolean;
  caption?: string | null;
  likeCount?: number | null;
  liked?: boolean;
  media: { id: string; url: string; mimeType: string }[];
};
export type PeopleKind = "followers" | "following" | "requests" | "blocked";
type Page<T> = { items: T[]; nextCursor: string | null };
type Pages<T> = InfiniteData<Page<T>, string | null>;

const query = (params: Record<string, string | null>) => {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params))
    if (value) search.set(key, value);
  return search.size ? `?${search}` : "";
};

export const useProfile = (username: string) =>
  useQuery({
    queryKey: ["profile", username],
    queryFn: () =>
      api<Profile>(`/profiles/by-username/${encodeURIComponent(username)}`),
  });

export const useContent = (profileId: string, kind: ContentKind) =>
  useInfiniteQuery({
    queryKey: ["profile-content", profileId, kind],
    queryFn: ({ pageParam }) =>
      api<Page<ContentItem>>(
        `/profiles/${profileId}/content/${kind}${query({ cursor: pageParam })}`,
      ),
    initialPageParam: null as string | null,
    getNextPageParam: (page) => page.nextCursor,
  });

const peoplePath = (kind: PeopleKind, profileId: string) =>
  kind === "requests"
    ? "/follows/requests"
    : kind === "blocked"
      ? "/profiles/blocked"
      : `/profiles/${profileId}/${kind}`;

export const usePeople = (kind: PeopleKind, profileId: string, q: string) =>
  useInfiniteQuery({
    queryKey: ["people", kind, profileId, q],
    queryFn: ({ pageParam }) =>
      api<Page<Person>>(
        `${peoplePath(kind, profileId)}${query({ q, cursor: pageParam })}`,
      ),
    initialPageParam: null as string | null,
    getNextPageParam: (page) => page.nextCursor,
    placeholderData: keepPreviousData,
    // Рӯйхат ҳар дафъа бо кушодани равзана аз нав пурсида мешавад.
    staleTime: 0,
  });

const mapItems = <T>(
  pages: Pages<T> | undefined,
  change: (items: T[]) => T[],
) =>
  pages && {
    ...pages,
    pages: pages.pages.map((page) => ({ ...page, items: change(page.items) })),
  };

// Дар рӯйхати кушода шахс дар ҷояш мемонад ва танҳо тугмааш иваз мешавад, мисли Instagram.
const setPersonStatus = (
  client: QueryClient,
  id: string,
  followStatus: FollowStatus,
) =>
  client.setQueriesData<Pages<Person>>({ queryKey: ["people"] }, (pages) =>
    mapItems(pages, (items) =>
      items.map((item) => (item.id === id ? { ...item, followStatus } : item)),
    ),
  );
// Ҳамон шахс дар огоҳиномаҳо (actor) ва натиҷаҳои ҷустуҷӯ (accounts) низ меояд.
type Lists = {
  notifications?: { actor: { id: string; followStatus: FollowStatus } }[];
  accounts?: { id: string; followStatus: FollowStatus }[];
};
function setStatusElsewhere(
  client: QueryClient,
  id: string,
  followStatus: FollowStatus,
) {
  patchFollow(client, id, followStatus);
  for (const key of ["notifications", "search"])
    client.setQueriesData<InfiniteData<Lists>>(
      { queryKey: [key] },
      (data) =>
        data && {
          ...data,
          pages: data.pages.map((page) => ({
            ...page,
            ...(page.notifications && {
              notifications: page.notifications.map((row) =>
                row.actor.id === id
                  ? { ...row, actor: { ...row.actor, followStatus } }
                  : row,
              ),
            }),
            ...(page.accounts && {
              accounts: page.accounts.map((row) =>
                row.id === id ? { ...row, followStatus } : row,
              ),
            }),
          })),
        },
    );
}
const dropPerson = (client: QueryClient, kind: PeopleKind, id: string) =>
  client.setQueriesData<Pages<Person>>(
    { queryKey: ["people", kind] },
    (pages) => mapItems(pages, (items) => items.filter((p) => p.id !== id)),
  );

// Ҳар амал: хато дар поён нишон дода мешавад, ҳолати пештара мемонад ва тугмаро боз пахш кардан мумкин аст.
// Тугма то аз сервер омадани ҳолати нав интизор мешавад.
function useAction<Input, Result = unknown>(
  run: (input: Input) => Promise<Result>,
  after?: (client: QueryClient, input: Input, result: Result) => unknown,
) {
  const t = useT();
  const client = useQueryClient();
  return useMutation<Result, ApiError, Input>({
    mutationFn: run,
    async onSuccess(result, input) {
      await after?.(client, input, result);
      await client.invalidateQueries({ queryKey: ["profile"] });
    },
    onError: (error) => showToast(errorText(t, error), "error"),
  });
}

export const useFollow = () =>
  useAction(
    ({ id, follow }: { id: string; follow: boolean }) =>
      follow
        ? api<{ status: FollowStatus }>("/follows", {
            method: "POST",
            body: { followingId: id },
          })
        : api<{ status: FollowStatus }>(`/follows/${id}`, { method: "DELETE" }),
    (client, { id }, { status }) => {
      setPersonStatus(client, id, status);
      setStatusElsewhere(client, id, status);
      // Дастрасӣ ба маводи пӯшида метавонад иваз шуда бошад.
      client.removeQueries({
        queryKey: ["profile-content", id],
        type: "inactive",
      });
    },
  );

export const useDecideRequest = () =>
  useAction(
    ({ id, accepted }: { id: string; accepted: boolean }) =>
      api("/follows/decision", {
        method: "PATCH",
        body: { followerId: id, accepted },
      }),
    (client, { id }) => {
      dropPerson(client, "requests", id);
      // Дархост аз огоҳиномаҳо ва шумораи нохонда низ меравад.
      client.invalidateQueries({ queryKey: ["notifications"] });
      refreshSession(client);
    },
  );

export const useRemoveFollower = () =>
  useAction(
    (id: string) => api(`/follows/followers/${id}`, { method: "DELETE" }),
    (client, id) => dropPerson(client, "followers", id),
  );

export const useRestrict = () =>
  useAction(
    ({ id, ...body }: { id: string } & Partial<Restriction>) =>
      api(`/profiles/${id}/restriction`, { method: "PATCH", body }),
    (client, { id, blocked }) => {
      if (blocked === undefined) return;
      if (!blocked) dropPerson(client, "blocked", id);
      client.removeQueries({ queryKey: ["profile-content", id] });
    },
  );

export const useVisibility = (id: string) =>
  useAction((visibility: Profile["visibility"]) =>
    api(`/accounts/${id}/visibility`, {
      method: "PATCH",
      body: { visibility },
    }),
  );

export type ProfileInput = {
  displayName?: string | null;
  bio?: string | null;
  links?: string[];
  avatarMediaId?: string | null;
};
const refreshSession = (client: QueryClient) =>
  client.invalidateQueries({ queryKey: SESSION_KEY });

const saveProfile = (id: string, body: ProfileInput) =>
  api(`/profiles/${id}`, { method: "PATCH", body });

// Хатои форма дар худи форма нишон дода мешавад, на дар toast.
export function useSaveProfile(id: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (body: ProfileInput) => saveProfile(id, body),
    async onSuccess() {
      await refreshSession(client);
      await client.invalidateQueries({ queryKey: ["profile"] });
    },
  });
}

const fail = (messageKey: string) =>
  Object.assign(new Error(messageKey), { status: 400, messageKey }) as ApiError;
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export const AVATAR_TYPES = ["image/jpeg", "image/png", "image/webp"];
const AVATAR_BYTES = 5_000_000;

// Файл бор мешавад, сервер онро месанҷад ва хурд мекунад, баъд он акси профил мешавад.
async function uploadAvatar(file: File) {
  if (!AVATAR_TYPES.includes(file.type))
    throw fail("errors.mediaTypeUnsupported");
  if (file.size > AVATAR_BYTES) throw fail("errors.mediaSizeLimit");
  const { id } = await api<{ id: string }>("/uploads/init", {
    method: "POST",
    headers: { "idempotency-key": crypto.randomUUID() },
    body: { kind: "avatar", mimeType: file.type, byteSize: file.size },
  });
  const sent = await fetch(`/api/uploads/${id}/content`, {
    method: "PUT",
    body: file,
  }).catch(() => null);
  if (!sent?.ok) {
    const data = await sent?.json().catch(() => null);
    throw fail(data?.messageKey ?? "errors.apiUnavailable");
  }
  await api(`/uploads/${id}/complete`, { method: "POST" });
  for (let i = 0; i < 120; i++) {
    const { state } = await api<{ state: string }>(`/uploads/${id}`);
    if (state === "PUBLISHED") return id;
    if (state === "FAILED") break;
    await wait(500);
  }
  throw fail("errors.mediaProcessingFailed");
}

// null: аксро нест кардан
export const useAvatar = (id: string) =>
  useAction(
    async (file: File | null) =>
      saveProfile(id, { avatarMediaId: file && (await uploadAvatar(file)) }),
    refreshSession,
  );

const changeItem = (
  client: QueryClient,
  { id, kind }: ContentItem,
  change: Partial<ContentItem>,
) =>
  client.setQueriesData<Pages<ContentItem>>(
    { queryKey: ["profile-content"] },
    (pages) =>
      mapItems(pages, (items) =>
        items.map((item) =>
          item.id === id && item.kind === kind ? { ...item, ...change } : item,
        ),
      ),
  );

// Лайк фавран намоён мешавад ва ҳангоми хато бармегардад.
export function useLike() {
  const t = useT();
  const client = useQueryClient();
  return useMutation({
    mutationFn: (item: ContentItem) =>
      api("/likes", {
        method: item.liked ? "DELETE" : "POST",
        body: { postId: item.id },
      }),
    onMutate: (item) =>
      changeItem(client, item, {
        liked: !item.liked,
        likeCount: (item.likeCount ?? 0) + (item.liked ? -1 : 1),
      }),
    onError(error, item) {
      changeItem(client, item, {
        liked: item.liked,
        likeCount: item.likeCount,
      });
      showToast(errorText(t, error), "error");
    },
  });
}

export const usePin = (profileId: string) =>
  useAction(
    ({ kind, id, pinned }: ContentItem) =>
      api(`/profiles/${profileId}/pins/${kind}/${id}`, {
        method: pinned ? "DELETE" : "PUT",
      }),
    (client) =>
      client.invalidateQueries({ queryKey: ["profile-content", profileId] }),
  );
