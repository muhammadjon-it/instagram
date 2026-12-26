import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { useFail } from "@/features/interactions/api";
import { setRefused } from "@/features/interactions/hiddenStore";
import { patchPost } from "@/features/interactions/patchPost";
import type { Audio, Post, ReelInfo } from "@/features/posts/api";
import { api } from "@/shared/api/client";
import { useT } from "@/shared/i18n/LocaleProvider";
import { showToast } from "@/shared/ui/toast";
import { setNote } from "./store";

export const TABS = ["for-you", "following", "friends"] as const;
export type Tab = (typeof TABS)[number];

export type Transition = "CUT" | "BLACK" | "WHITE";
export type Clip = {
  key: string;
  mediaId?: string;
  file?: File;
  url: string;
  mimeType: string;
  isImage: boolean;
  durationMs: number; // дарозии файл, барои акс ҳадди намоиш
  startMs: number;
  endMs: number;
  speed: number;
  transition: Transition; // пеш аз ин клип
};
export type Cue = { startMs: number; endMs: number; text: string };
export type Template = {
  id: string;
  username: string;
  audio: Audio | null;
  audioStartMs: number;
  slots: { lengthMs: number; transition: Transition }[];
};
export type ReelEdit = {
  trim: { startMs: number; endMs: number };
  cover: { atMs: number; mediaId: string | null };
  audio: {
    id: string | null;
    startMs: number;
    videoVolume: number;
    audioVolume: number;
  };
  remixOfId: string | null;
  clips: {
    mediaId: string;
    media: Post["media"][number];
    startMs: number;
    endMs: number;
    speed: number;
    transition: Transition;
  }[];
  subtitles: Cue[];
  trial: boolean;
};
export type Reel = Post & {
  reel: ReelInfo;
  // Танҳо дар бахши Friends: кӣ аз дӯстон вокуниш кард.
  friends?: {
    count: number;
    people: { id: string; username: string; avatarMediaId: string | null }[];
  };
  edit?: ReelEdit; // Draft ва нокоми худам
};
type ReelPage = { reels: Reel[]; nextCursor: string | null };
const after = (cursor: string | null) => (cursor ? `cursor=${cursor}` : "");
const pages = {
  initialPageParam: null as string | null,
  getNextPageParam: (page: { nextCursor: string | null }) => page.nextCursor,
};

// Рӯйхат ҳангоми тамошо худкор иваз намешавад. Reels-ро аз нав кушодан рӯйхати навро меорад.
export const useReelList = (tab: Tab) =>
  useInfiniteQuery({
    queryKey: ["reels", tab],
    queryFn: ({ pageParam }) =>
      api<ReelPage>(`/reels?tab=${tab}&${after(pageParam)}`),
    ...pages,
    staleTime: Infinity,
    gcTime: 30 * 60_000,
    refetchOnReconnect: false,
    refetchOnWindowFocus: false,
  });

// Аз пайванди мустақим. Калид бо usePost якест, пас лайк ва шарҳ онро низ нав мекунанд.
export const useReel = (id: string | null) =>
  useQuery({
    queryKey: ["post", id],
    queryFn: () => api<Reel>(`/posts/${encodeURIComponent(id!)}`),
    enabled: id !== null,
    staleTime: 0,
    gcTime: 0,
    refetchInterval: ({ state }) =>
      state.data?.state === "PROCESSING" ? 2000 : false,
  });

export function useNote({ id, authorId }: Pick<Post, "id" | "authorId">) {
  const client = useQueryClient();
  const onError = useFail();
  const preference = useMutation({
    mutationFn: (kind: ReelInfo["preference"]) =>
      kind
        ? api(`/posts/${id}/preference`, { method: "PUT", body: { kind } })
        : api(`/posts/${id}/preference`, { method: "DELETE" }),
    onSuccess(_, kind) {
      patchPost(client, id, (post) => ({
        ...post,
        reel: post.reel && { ...post.reel, preference: kind },
      }));
      setNote(
        id,
        kind === "INTERESTED"
          ? "interested"
          : kind
            ? "notInterested"
            : undefined,
      );
    },
    onError,
  });
  const suggest = useMutation({
    mutationFn: (suggested: boolean) =>
      api(`/profiles/${authorId}/suggestions`, {
        method: suggested ? "PUT" : "DELETE",
      }),
    onSuccess(_, suggested) {
      setNote(id, suggested ? undefined : "noSuggest");
      setRefused(authorId, !suggested);
    },
    onError,
  });
  return { preference, suggest };
}

// Танзимҳои Reel-и худам: иҷозати Download, Remix ва Share to Feed (010-AC23, AC28).
export function useReelSettings(id: string) {
  const t = useT();
  const client = useQueryClient();
  const onError = useFail();
  return useMutation({
    mutationFn: (
      body: Partial<
        Pick<
          ReelInfo,
          "inFeed" | "allowDownload" | "allowRemix" | "allowTemplate"
        >
      > & { cover?: { atMs?: number; mediaId?: string } },
    ) => api<Reel>(`/reels/${id}`, { method: "PATCH", body }),
    onSuccess(saved, body) {
      patchPost(client, id, () => saved);
      client.invalidateQueries({ queryKey: ["profile-content"] });
      showToast(body.cover ? t.reels.coverSaved : t.reels.settingSaved);
    },
    onError,
  });
}

export function downloadReel(id: string) {
  const link = document.createElement("a");
  link.href = `/api/reels/${id}/download`;
  link.download = "";
  link.click();
}

// ---- Садо
export type AudioPage = Audio & { reelCount: number; saved: boolean };
export const useAudio = (id: string) =>
  useQuery({
    queryKey: ["audio", id],
    queryFn: () => api<AudioPage>(`/audio/${encodeURIComponent(id)}`),
    staleTime: 0,
    gcTime: 0,
  });
export const useAudioReels = (id: string, enabled: boolean) =>
  useInfiniteQuery({
    queryKey: ["audio-reels", id],
    queryFn: ({ pageParam }) =>
      api<ReelPage>(
        `/audio/${encodeURIComponent(id)}/reels?${after(pageParam)}`,
      ),
    ...pages,
    enabled,
    staleTime: 0,
    gcTime: 0,
  });
export const useSavedAudio = () =>
  useInfiniteQuery({
    queryKey: ["audio-saved"],
    queryFn: ({ pageParam }) =>
      api<{
        items: { id: string; audio: Audio | null }[];
        nextCursor: string | null;
      }>(`/audio/saved?${after(pageParam)}`),
    ...pages,
    staleTime: 0,
    gcTime: 0,
  });
export function useSaveAudio() {
  const t = useT();
  const client = useQueryClient();
  const onError = useFail();
  return useMutation({
    mutationFn: ({ id, saved }: { id: string; saved: boolean }) =>
      api(`/audio/${id}/save`, { method: saved ? "PUT" : "DELETE" }),
    onSuccess(_, { id, saved }) {
      client.setQueryData<AudioPage>(
        ["audio", id],
        (audio) => audio && { ...audio, saved },
      );
      showToast(saved ? t.reels.audio.saved : t.reels.audio.unsaved);
      return client.invalidateQueries({ queryKey: ["audio-saved"] });
    },
    onError,
  });
}

// ---- Draft ва таърих
export const DRAFTS = ["reel-drafts"];
export const useDrafts = (enabled: boolean) =>
  useQuery({
    queryKey: DRAFTS,
    queryFn: () => api<{ reels: Reel[] }>("/reels/drafts"),
    enabled,
    staleTime: 0,
  });

export type HistoryFilter = { from: string; to: string; author: string };
const HISTORY = ["reel-history"];
export const useWatchHistory = (filter: HistoryFilter) =>
  useInfiniteQuery({
    queryKey: [...HISTORY, filter],
    queryFn: ({ pageParam }) =>
      api<{
        items: { viewedAt: string; reel: Reel }[];
        nextCursor: string | null;
      }>(
        `/reels/history?${new URLSearchParams({ ...filter, ...(pageParam && { cursor: pageParam }) })}`,
      ),
    ...pages,
    staleTime: 0,
    gcTime: 0,
  });
// id: як Reel, бе он ҳама.
export function useClearHistory() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (id?: string) =>
      api(`/reels/history${id ? `/${id}` : ""}`, { method: "DELETE" }),
    onSuccess: () => client.invalidateQueries({ queryKey: HISTORY }),
    onError: useFail(),
  });
}
