"use client";

import { Repeat2 } from "lucide-react";
import { cn } from "cn";
import { useState } from "react";
import type { Post } from "@/features/posts/api";
import { countCharacters } from "@/features/posts/captionText";
import { SMALL_DIALOG } from "@/features/profile/ConfirmDialog";
import { formatCount } from "@/features/profile/format";
import { errorText } from "@/shared/i18n/errorText";
import { useLocale, useT } from "@/shared/i18n/LocaleProvider";
import { Button } from "@/shared/ui/button";
import { Dialog, DialogContent } from "@/shared/ui/dialog";
import { Field } from "@/shared/ui/input";
import { showToast } from "@/shared/ui/toast";
import { useCancelRepost, useRepost } from "./api";

const MAX_NOTE = 60;

export function RepostButton({ post }: { post: Post }) {
  const t = useT();
  const { locale } = useLocale();
  const cancel = useCancelRepost(post.id);
  const [open, setOpen] = useState(false);
  const { reposted } = post.viewer;
  return (
    <>
      <Button
        variant="ghost"
        size="icon"
        data-action
        aria-label={t.interactions.repost}
        aria-pressed={reposted}
        disabled={cancel.isPending}
        onClick={() => (reposted ? cancel.mutate() : setOpen(true))}
      >
        <Repeat2
          aria-hidden="true"
          className={cn("size-6", reposted && "text-primary")}
        />
      </Button>
      {post.repostCount > 0 && (
        <span data-reposts className="-ml-0.5 pr-[7px] font-semibold">
          {formatCount(post.repostCount, locale)}
        </span>
      )}
      {open && <RepostDialog id={post.id} onClose={() => setOpen(false)} />}
    </>
  );
}

export function RepostDialog({
  id,
  onClose,
}: {
  id: string;
  onClose: () => void;
}) {
  const t = useT();
  const [note, setNote] = useState("");
  const repost = useRepost(id);
  const tooLong = countCharacters(note) > MAX_NOTE;
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent title={t.interactions.repost} className={SMALL_DIALOG}>
        <form
          className="flex flex-col gap-3 p-5"
          onSubmit={(event) => {
            event.preventDefault();
            repost.mutate(note, {
              onSuccess() {
                showToast(t.interactions.reposted);
                onClose();
              },
            });
          }}
        >
          <Field
            label={t.interactions.repostNote}
            value={note}
            error={
              tooLong
                ? t.interactions.noteTooLong
                : repost.error
                  ? errorText(t, repost.error)
                  : undefined
            }
            onChange={(event) => setNote(event.target.value)}
          />
          <Button
            type="submit"
            size="profile"
            pending={repost.isPending}
            disabled={tooLong}
          >
            {t.interactions.repost}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
