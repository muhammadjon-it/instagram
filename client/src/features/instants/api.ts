import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { useFail } from "@/features/interactions/api";
import type { Media } from "@/features/posts/api";
import { uploadImage } from "@/features/profile/useProfile";
import { api, toError } from "@/shared/api/client";

export const MAX_CAPTION = 100;
export type Audience = "FRIENDS" | "CLOSE_FRIENDS" | "LIST";
export type Received = {
  id: string;
  createdAt: string;
  author: {
    id: string;
    username: string;
    displayName: string | null;
    avatarMediaId: string | null;
  };
};
export type OwnInstant = {
  id: string;
  media: Media;
  caption: string | null;
  audience: Audience;
  createdAt: string;
  expiresAt: string;
  sentTo: number;
  openedBy: number;
};

export const INSTANTS_KEY = ["instants"];
const ARCHIVE_KEY = ["instant-archive"];

export const useInstants = () =>
  useQuery({
    queryKey: INSTANTS_KEY,
    queryFn: () => api<{ instants: Received[] }>("/instants"),
    staleTime: 0,
  });

export function useSendInstant() {
  const client = useQueryClient();
  return useMutation({
    async mutationFn({
      photo,
      caption,
      audience,
      listId,
    }: {
      photo: File;
      caption: string;
      audience: Audience;
      listId: string | null;
    }) {
      const mediaId = await uploadImage(photo, "instant");
      return api<{ id: string; sentTo: number }>("/instants", {
        method: "POST",
        headers: { "idempotency-key": crypto.randomUUID() },
        body: {
          mediaId,
          audience,
          ...(listId && { listId }),
          ...(caption && { caption }),
        },
      });
    },
    onSuccess: () => client.invalidateQueries({ queryKey: ARCHIVE_KEY }),
    onError: useFail(),
  });
}

export function useUndoInstant() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      api<{ undone: number }>(`/instants/${id}/undo`, {
        method: "POST",
        body: {},
      }),
    onSuccess: () => client.invalidateQueries({ queryKey: ARCHIVE_KEY }),
    onError: useFail(),
  });
}

// Акс танҳо дар ҳамин ҷавоб меояд: дафъаи дуюм сервер онро намедиҳад (013-AC17).
export async function openInstant(id: string) {
  const response = await fetch(`/api/instants/${id}/open`, {
    method: "POST",
    cache: "no-store",
  }).catch(() => {
    throw toError(0);
  });
  if (!response.ok)
    throw toError(response.status, await response.json().catch(() => null));
  const caption = response.headers.get("x-instant-caption");
  return {
    url: URL.createObjectURL(await response.blob()),
    caption: caption && decodeURIComponent(caption),
  };
}

export const replyToInstant = (id: string, body: string, key: string) =>
  api(`/instants/${id}/reply`, {
    method: "POST",
    body: { body, clientMessageId: key },
  });

export const useInstantArchive = () =>
  useInfiniteQuery({
    queryKey: ARCHIVE_KEY,
    queryFn: ({ pageParam }) =>
      api<{ instants: OwnInstant[]; nextCursor: string | null }>(
        `/instants/archive${pageParam ? `?cursor=${pageParam}` : ""}`,
      ),
    initialPageParam: null as string | null,
    getNextPageParam: (page) => page.nextCursor,
    staleTime: 0,
  });
export function useDeleteInstant() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api(`/instants/${id}`, { method: "DELETE" }),
    onSuccess: () => client.invalidateQueries({ queryKey: ARCHIVE_KEY }),
    onError: useFail(),
  });
}
