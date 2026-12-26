import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useFail } from "@/features/interactions/api";
import { api } from "@/shared/api/client";

export type QuickReply = { id: string; shortcut: string; body: string };
export const MAX_REPLIES = 20;
const KEY = ["quick-replies"];

export const useReplies = (enabled = true) =>
  useQuery({
    queryKey: KEY,
    queryFn: () => api<{ replies: QuickReply[] }>("/business/replies"),
    enabled,
  });

export function useReplyAction<Input>(run: (input: Input) => Promise<unknown>) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: run,
    onSuccess: () => client.invalidateQueries({ queryKey: KEY }),
    onError: useFail(),
  });
}
