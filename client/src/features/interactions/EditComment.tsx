"use client";

import { useState } from "react";
import { SMALL_DIALOG } from "@/features/profile/ConfirmDialog";
import { useT } from "@/shared/i18n/LocaleProvider";
import { Button } from "@/shared/ui/button";
import { Dialog, DialogContent } from "@/shared/ui/dialog";
import { useManageComment, type Comment } from "./api";

export const EDIT_MS = 15 * 60_000;

// Таҳрири шарҳи худ дар 15 дақиқаи аввал (R-195). Вақтро сервер низ месанҷад.
export function EditComment({
  comment,
  onClose,
}: {
  comment: Comment;
  onClose: () => void;
}) {
  const t = useT();
  const words = t.postTools;
  const [text, setText] = useState(comment.body);
  const save = useManageComment(comment);
  const isEmpty = !text.trim() && !comment.sticker;
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent title={words.editComment} className={SMALL_DIALOG}>
        <form
          className="flex flex-col gap-3 p-5"
          onSubmit={(event) => {
            event.preventDefault();
            save.mutate({ body: text }, { onSuccess: onClose });
          }}
        >
          <textarea
            autoFocus
            value={text}
            maxLength={2200}
            rows={4}
            aria-label={words.commentText}
            onChange={(event) => setText(event.target.value)}
            className="w-full resize-none rounded-xl border border-line bg-transparent p-3 text-base md:text-sm"
          />
          <Button
            type="submit"
            size="profile"
            pending={save.isPending}
            disabled={isEmpty || text === comment.body}
          >
            {words.save}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
