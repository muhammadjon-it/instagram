"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { refreshChats, type Chat } from "@/features/direct/api";
import { MAX_TITLE } from "@/features/groups/api";
import { useFail } from "@/features/interactions/api";
import { SMALL_DIALOG } from "@/features/profile/ConfirmDialog";
import { api } from "@/shared/api/client";
import { useT } from "@/shared/i18n/LocaleProvider";
import { Button } from "@/shared/ui/button";
import { Dialog, DialogContent } from "@/shared/ui/dialog";
import { Field } from "@/shared/ui/input";
import { startProgress } from "@/shared/ui/NavProgress";

// Канали нав: танҳо ном лозим аст, одамон худашон дохил мешаванд (R-177).
export function NewChannel({ onClose }: { onClose: () => void }) {
  const t = useT();
  const router = useRouter();
  const client = useQueryClient();
  const [title, setTitle] = useState("");
  const create = useMutation({
    mutationFn: () =>
      api<Chat>("/channels", { method: "POST", body: { title } }),
    onSuccess({ id }) {
      onClose();
      refreshChats(client);
      client.invalidateQueries({ queryKey: ["channels"] });
      startProgress(`/direct/t/${id}`);
      router.push(`/direct/t/${id}`);
    },
    onError: useFail(),
  });
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent title={t.channels.create} className={SMALL_DIALOG}>
        <form
          className="flex flex-col gap-4 p-5"
          onSubmit={(event) => {
            event.preventDefault();
            if (title.trim() && !create.isPending) create.mutate();
          }}
        >
          <p className="text-sm text-muted">{t.channels.hint}</p>
          <Field
            autoFocus
            label={t.channels.name}
            value={title}
            maxLength={MAX_TITLE}
            onChange={(event) => setTitle(event.target.value)}
          />
          <Button
            type="submit"
            size="profile"
            disabled={!title.trim()}
            pending={create.isPending}
          >
            {t.channels.create}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
