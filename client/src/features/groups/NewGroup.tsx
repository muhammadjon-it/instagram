"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { refreshChats } from "@/features/direct/api";
import { useFail } from "@/features/interactions/api";
import { useT } from "@/shared/i18n/LocaleProvider";
import { startProgress } from "@/shared/ui/NavProgress";
import { createGroup, MAX_MEMBERS } from "./api";
import { PeoplePicker } from "./PeoplePicker";

// 2–9 нафари дигар: гурӯҳи 3–10 нафара, созанда admin (014-AC1).
export function NewGroup({ onClose }: { onClose: () => void }) {
  const t = useT();
  const router = useRouter();
  const client = useQueryClient();
  const create = useMutation({
    mutationFn: createGroup,
    onSuccess({ id }) {
      onClose();
      refreshChats(client);
      startProgress(`/direct/t/${id}`);
      router.push(`/direct/t/${id}`);
    },
    onError: useFail(),
  });
  return (
    <PeoplePicker
      title={t.groups.create}
      action={t.groups.create}
      min={2}
      max={MAX_MEMBERS - 1}
      named
      pending={create.isPending}
      onSubmit={(accountIds, title) =>
        create.mutate({ accountIds, ...(title && { title }) })
      }
      onClose={onClose}
    />
  );
}
