"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { patchFollow } from "@/features/interactions/patchPost";
import { flip } from "@/features/interactions/switches";
import { useFollow, type FollowStatus } from "@/features/profile/useProfile";
import { api } from "@/shared/api/client";

export type Suggestion = {
  id: string;
  username: string;
  displayName: string | null;
  avatarMediaId: string | null;
  visibility: "PUBLIC" | "PRIVATE";
  followStatus: FollowStatus;
  followedBy: string | null;
  mutualCount: number;
};

// Бо бозгашт ба Home аз нав пурсида мешавад (обунашудаҳо мераванд), вале на зери дасти корбар.
export const useSuggestions = () =>
  useQuery({
    queryKey: ["suggestions"],
    queryFn: () => api<{ accounts: Suggestion[] }>("/follows/suggestions"),
    staleTime: 0,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });

// Обуна аз панел ё пости тавсияшуда: тугма фавран иваз мешавад, ҳангоми хато бармегардад.
export function useQuickFollow() {
  const client = useQueryClient();
  const follow = useFollow();
  return ({
    id,
    followStatus,
    visibility,
  }: {
    id: string;
    followStatus: FollowStatus;
    visibility?: Suggestion["visibility"];
  }) => {
    const on = visibility === "PRIVATE" ? "PENDING" : "ACCEPTED";
    void flip(`follow:${id}`, followStatus !== null, {
      send: async (following) => {
        await follow.mutateAsync({ id, follow: following });
        client.invalidateQueries({ queryKey: ["stories", "bar"] });
      },
      show: (following) => patchFollow(client, id, following ? on : null),
      // Матни хаторо худи useFollow нишон медиҳад.
      onError: () => {},
    });
  };
}
