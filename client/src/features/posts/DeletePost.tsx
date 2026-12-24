"use client";

import { ConfirmDialog } from "@/features/profile/ConfirmDialog";
import { errorText } from "@/shared/i18n/errorText";
import { useT } from "@/shared/i18n/LocaleProvider";
import { showToast } from "@/shared/ui/toast";
import { useDeletePost } from "./api";

export function DeletePost({
  id,
  onClose,
  onDeleted,
}: {
  id: string;
  onClose: () => void;
  onDeleted?: () => void;
}) {
  const t = useT();
  const remove = useDeletePost(id);
  return (
    <ConfirmDialog
      title={t.posts.removeTitle}
      text={remove.error ? errorText(t, remove.error) : t.posts.removeHint}
      action={remove.error ? t.common.retry : t.posts.remove}
      danger
      pending={remove.isPending}
      onClose={onClose}
      onConfirm={() =>
        remove.mutate(undefined, {
          onSuccess() {
            showToast(t.posts.removed);
            onClose();
            onDeleted?.();
          },
        })
      }
    />
  );
}
