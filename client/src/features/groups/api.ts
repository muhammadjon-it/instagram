import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  patchChat,
  refreshChats,
  syncChat,
  type Chat,
} from "@/features/direct/api";
import { useFail } from "@/features/interactions/api";
import { api } from "@/shared/api/client";

export const MAX_MEMBERS = 10;
export const MAX_TITLE = 100;

export const createGroup = (body: { accountIds: string[]; title?: string }) =>
  api<Chat>("/groups", { method: "POST", body });

// Ҳар амал чатро бо ҳолати нав медиҳад; сатри хурди он бо канали зинда ё syncChat меояд.
export function useGroupAction<Input>(
  id: string,
  run: (input: Input) => Promise<Chat>,
) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: run,
    async onSuccess(chat) {
      patchChat(client, id, (data) => ({ ...data, chat }));
      refreshChats(client);
      await syncChat(client, id).catch(() => {});
    },
    onError: useFail(),
  });
}
