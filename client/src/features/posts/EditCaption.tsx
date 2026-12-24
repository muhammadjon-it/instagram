"use client";

import { useState } from "react";
import { errorText } from "@/shared/i18n/errorText";
import { useT } from "@/shared/i18n/LocaleProvider";
import { Button } from "@/shared/ui/button";
import { Dialog, DialogContent } from "@/shared/ui/dialog";
import { showToast } from "@/shared/ui/toast";
import { useEditPost, type Post } from "./api";
import { countCharacters, MAX_CAPTION } from "./captionText";
import { CaptionField } from "./CaptionField";

export function EditCaption({
  post,
  onClose,
}: {
  post: Post;
  onClose: () => void;
}) {
  const t = useT();
  const [text, setText] = useState(post.caption ?? "");
  const edit = useEditPost(post.id);
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent title={t.posts.editTitle}>
        <form
          className="flex flex-col gap-4 p-5"
          onSubmit={(event) => {
            event.preventDefault();
            edit.mutate(text, {
              onSuccess() {
                showToast(t.posts.saved);
                onClose();
              },
            });
          }}
        >
          <CaptionField value={text} onChange={setText} />
          {edit.error && (
            <p role="alert" className="text-sm text-danger-ink">
              {errorText(t, edit.error)}
            </p>
          )}
          <Button
            type="submit"
            size="profile"
            pending={edit.isPending}
            disabled={countCharacters(text) > MAX_CAPTION}
          >
            {t.posts.save}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
