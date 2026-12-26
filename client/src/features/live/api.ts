import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { useFail } from "@/features/interactions/api";
import { api } from "@/shared/api/client";

export type Person = {
  id: string;
  username: string;
  displayName: string | null;
  avatarMediaId: string | null;
};
export type GuestStatus =
  "INVITED" | "REQUESTED" | "JOINED" | "LEFT" | "REMOVED" | "DECLINED";
export type Audience = "ALL" | "CLOSE_FRIENDS";
export type LiveComment = {
  id: string;
  kind: "COMMENT" | "QUESTION";
  author: Person;
  body: string;
  createdAt: string;
};
export type Live = {
  id: string;
  title: string | null;
  audience: Audience;
  host: Person;
  isHost: boolean;
  ended: boolean;
  startedAt: string;
  maxMs: number;
  hostLost: boolean;
  commentsOff: boolean;
  pinned: LiveComment | null;
  question: LiveComment | null;
  guests: (Person & { status: GuestStatus; blocked: boolean })[];
  myGuest: GuestStatus | null;
  recordedParts?: number | null; // танҳо барои пахшкунанда; null: сабт нест
  stats?: { durationMs: number; viewers: number; hearts: number };
};
export type Limits = {
  allowed: boolean;
  reason: "PRIVATE" | "FOLLOWERS" | null;
  followers: number;
  needed: number;
  closeFriends: number;
  activeId: string | null;
  recording: boolean;
};
export type Recording = {
  id: string;
  title: string | null;
  startedAt: string;
  state: "RECORDING" | "PROCESSING" | "READY" | "FAILED";
  durationMs: number | null;
  size: number | null;
  incomplete: boolean;
  expiresAt: string;
};

export const useLimits = () =>
  useQuery({
    queryKey: ["live-limits"],
    queryFn: () => api<Limits>("/live/limits"),
    staleTime: 0,
    gcTime: 0,
  });
export const useLiveInfo = (id: string) =>
  useQuery({
    queryKey: ["live", id],
    queryFn: () => api<Live>(`/live/${id}`),
    staleTime: Infinity,
    gcTime: 0,
    retry: false,
  });
export const startLive = (
  body: { title: string | null; audience: Audience },
  key: string,
) =>
  api<{ id: string }>("/live", {
    method: "POST",
    body,
    headers: { "idempotency-key": key },
  });

// Ҳолати нав ба ҳама бо канали зинда меояд, пас ҷавоби ин дархостҳо лозим нест.
export function useLiveAction(id: string) {
  const onError = useFail();
  return useMutation({
    mutationFn: ({
      path = "",
      method = "PATCH",
      body,
    }: {
      path?: string;
      method?: string;
      body?: unknown;
    }) => api<unknown>(`/live/${id}${path}`, { method, body }),
    onError,
  });
}
export const useViewers = (id: string) =>
  useQuery({
    queryKey: ["live-viewers", id],
    queryFn: () => api<{ viewers: Person[] }>(`/live/${id}/viewers`),
    staleTime: 0,
    refetchInterval: 3000,
  });
export const questionsKey = (id: string) => ["live-questions", id];
export const useQuestions = (id: string, enabled: boolean) =>
  useQuery({
    queryKey: questionsKey(id),
    queryFn: () =>
      api<{ questions: (LiveComment & { answered: boolean })[] }>(
        `/live/${id}/questions`,
      ),
    enabled,
    staleTime: 0,
  });

const RECORDINGS = ["live-recordings"];
export const useRecordings = () =>
  useInfiniteQuery({
    queryKey: RECORDINGS,
    queryFn: ({ pageParam }) =>
      api<{ recordings: Recording[]; nextCursor: string | null }>(
        `/live/recordings${pageParam ? `?cursor=${pageParam}` : ""}`,
      ),
    initialPageParam: null as string | null,
    getNextPageParam: (page) => page.nextCursor,
    staleTime: 0,
    refetchInterval: ({ state }) =>
      state.data?.pages.some((page) =>
        page.recordings.some((row) =>
          ["RECORDING", "PROCESSING"].includes(row.state),
        ),
      )
        ? 3000
        : false,
  });
export function useDeleteRecording() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      api(`/live/recordings/${id}`, { method: "DELETE" }),
    onSuccess: () => client.invalidateQueries({ queryKey: RECORDINGS }),
    onError: useFail(),
  });
}
export const useMakeReel = () =>
  useMutation({
    mutationFn: ({
      id,
      ...body
    }: {
      id: string;
      startMs: number;
      endMs: number;
    }) =>
      api<{ reelId: string }>(`/live/recordings/${id}/reel`, {
        method: "POST",
        body,
      }),
    onError: useFail(),
  });
