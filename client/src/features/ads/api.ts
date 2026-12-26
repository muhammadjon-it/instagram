import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useFail } from "@/features/interactions/api";
import type { Media, Post } from "@/features/posts/api";
import { api } from "@/shared/api/client";
import type { Topic } from "@/shared/i18n/topics";

export const GOALS = ["PROFILE", "CONTACT", "VIEWS"] as const;
export type Goal = (typeof GOALS)[number];
export type AdState = "ACTIVE" | "PAUSED" | "ENDED";
type Cabinet = {
  balance: number;
  audience: number; // чанд нафар метавонад таблиғро бинад
  ads: {
    id: string;
    goal: Goal;
    budget: number;
    spent: number;
    state: AdState;
    endsAt: string;
    media: Media[];
  }[];
  history: {
    id: string;
    kind: "GRANT" | "BUDGET" | "REFUND";
    amount: number;
    createdAt: string;
  }[];
};
export type FeedAdItem = { id: string; goal: Goal; post: Post };
const MINE = ["ads", "mine"];

export const useCabinet = () =>
  useQuery({
    queryKey: MINE,
    queryFn: () => api<Cabinet>("/ads"),
    staleTime: 0,
  });
export const useNextAds = (enabled: boolean) =>
  useQuery({
    queryKey: ["ads", "next"],
    queryFn: () => api<{ ads: FeedAdItem[] }>("/ads/next"),
    enabled,
    staleTime: 60_000,
  });

function useCabinetAction<Input>(run: (input: Input) => Promise<Cabinet>) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: run,
    onSuccess: (cabinet) => client.setQueryData(MINE, cabinet),
    onError: useFail(),
  });
}
export const useCreateAd = () =>
  useCabinetAction(
    (body: {
      postId: string;
      goal: Goal;
      topics: Topic[];
      days: number;
      budget: number;
    }) => api<Cabinet>("/ads", { method: "POST", body }),
  );
export const useChangeAd = () =>
  useCabinetAction(({ id, state }: { id: string; state: AdState }) =>
    api<Cabinet>(`/ads/${id}`, { method: "PATCH", body: { state } }),
  );
