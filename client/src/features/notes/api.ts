import {
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
} from "@tanstack/react-query";
import { useFail } from "@/features/interactions/api";
import type { Audio } from "@/features/posts/api";
import { api } from "@/shared/api/client";
import type { NoteColor } from "./NoteContent";

export const MAX_NOTE = 60;
export type NoteAudience = "FRIENDS" | "CLOSE_FRIENDS" | "LIST";
export type Note = {
  id: string;
  body: string;
  audience: NoteAudience;
  audio: Audio | null;
  place: string | null;
  sticker: string | null;
  color: NoteColor | null;
  commentsOn: boolean;
  createdAt: string;
  expiresAt: string;
};
export type Author = {
  id: string;
  username: string;
  displayName: string | null;
  avatarMediaId: string | null;
};

const KEY = ["notes"];
export const useNotes = () =>
  useQuery({
    queryKey: KEY,
    queryFn: () =>
      api<{ own: Note | null; notes: (Note & { author: Author })[] }>("/notes"),
    staleTime: 0,
    // Note баъди 24 соат меравад, ва дӯстон навашро менависанд.
    refetchInterval: 60_000,
  });
const refresh = (client: QueryClient) =>
  Promise.all([
    client.invalidateQueries({ queryKey: KEY }),
    // Профил Note-и соҳибашро дорад.
    client.invalidateQueries({ queryKey: ["profile"] }),
  ]);

export function useSaveNote() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (body: {
      body: string;
      audience: NoteAudience;
      listId?: string;
      commentsOn: boolean;
      audioId?: string;
      place?: string;
      sticker?: string;
      color?: NoteColor;
    }) => api<Note>("/notes", { method: "PUT", body }),
    onSuccess: () => refresh(client),
    onError: useFail(),
  });
}
export function useDeleteNote() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: () => api("/notes", { method: "DELETE" }),
    onSuccess: () => refresh(client),
    onError: useFail(),
  });
}

// Ҳамон қоидаи сервер: як emoji як аломат аст.
const segmenter = new Intl.Segmenter();
export const countCharacters = (text: string) =>
  [...segmenter.segment(text)].length;
