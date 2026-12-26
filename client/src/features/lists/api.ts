import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { useFail, type Account } from "@/features/interactions/api";
import { api } from "@/shared/api/client";

export type PeopleList = { id: string; name: string; count: number };
export const MAX_LISTS = 10;
export const MAX_NAME = 30;
// Касоне, ки Story-и маро намебинанд (R-163).
export const HIDDEN = "story-hidden";
const LISTS = ["people-lists"];

export const usePeopleLists = () =>
  useQuery({
    queryKey: LISTS,
    queryFn: () =>
      api<{ lists: PeopleList[]; hidden: number }>("/people-lists"),
    staleTime: 0,
  });

export function useListAction<Input>(run: (input: Input) => Promise<unknown>) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: run,
    onSuccess: () => client.invalidateQueries({ queryKey: LISTS }),
    onError: useFail(),
  });
}
export const createList = (name: string) =>
  api<PeopleList>("/people-lists", { method: "POST", body: { name } });
export const renameList = ({ id, name }: { id: string; name: string }) =>
  api<PeopleList>(`/people-lists/${id}`, { method: "PATCH", body: { name } });
export const deleteList = (id: string) =>
  api(`/people-lists/${id}`, { method: "DELETE" });

// Барои AccountPicker: ҳамон ду рӯйхат, танҳо бо id-и худ.
export const listPeopleHook =
  (id: string) => (list: "members" | "suggested", q: string) =>
    useInfiniteQuery({
      queryKey: [...LISTS, id, list, q],
      queryFn: ({ pageParam }) =>
        api<{ accounts: Account[]; nextCursor: string | null }>(
          `/people-lists/${id}/members?list=${list}&q=${encodeURIComponent(q)}${pageParam ? `&cursor=${pageParam}` : ""}`,
        ),
      initialPageParam: null as string | null,
      getNextPageParam: (last) => last.nextCursor,
      staleTime: 0,
    });
export const setPersonHook = (id: string) => () => {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ id: accountId, on }: { id: string; on: boolean }) =>
      api(`/people-lists/${id}/members/${accountId}`, {
        method: on ? "PUT" : "DELETE",
      }),
    onSuccess: () => client.invalidateQueries({ queryKey: LISTS }),
  });
};
