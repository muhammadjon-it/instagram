"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ArrowDown, ArrowUp, Trash2 } from "lucide-react";
import { useState } from "react";
import { useFail } from "@/features/interactions/api";
import { patchPost } from "@/features/interactions/patchPost";
import { SMALL_DIALOG } from "@/features/profile/ConfirmDialog";
import { api } from "@/shared/api/client";
import { useT } from "@/shared/i18n/LocaleProvider";
import { Button } from "@/shared/ui/button";
import { Dialog, DialogContent } from "@/shared/ui/dialog";
import { showToast } from "@/shared/ui/toast";
import { refreshOwnPosts, type Post } from "./api";
import { Thumb } from "./Thumb";

// Тартиб ва ҳазфи слайд баъди нашр (R-193). Ҳадди ақал як слайд мемонад.
export function SlidesDialog({
  post,
  onClose,
}: {
  post: Post;
  onClose: () => void;
}) {
  const t = useT();
  const words = t.postTools;
  const client = useQueryClient();
  const [files, setFiles] = useState(post.media);
  const save = useMutation({
    mutationFn: () =>
      api<Post>(`/posts/${post.id}/slides`, {
        method: "PUT",
        body: { ids: files.map((file) => file.id) },
      }),
    onSuccess(saved) {
      patchPost(client, post.id, () => saved);
      showToast(words.saved);
      onClose();
      return refreshOwnPosts(client);
    },
    onError: useFail(),
  });
  const move = (from: number, to: number) => {
    const next = [...files];
    next.splice(to, 0, ...next.splice(from, 1));
    setFiles(next);
  };
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent title={words.slides} className={SMALL_DIALOG}>
        <div className="flex max-h-[75dvh] flex-col gap-3 overflow-y-auto p-5">
          <p className="text-sm text-muted">{words.slidesHint}</p>
          <ol className="flex flex-col gap-2">
            {files.map((file, index) => (
              <li key={file.id} className="flex items-center gap-2">
                <span className="w-5 text-center text-sm text-muted">
                  {index + 1}
                </span>
                <Thumb media={file} className="size-16 rounded-md" />
                <span className="flex-1" />
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={words.earlier(index + 1)}
                  disabled={!index}
                  onClick={() => move(index, index - 1)}
                >
                  <ArrowUp className="size-5" aria-hidden="true" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={words.later(index + 1)}
                  disabled={index === files.length - 1}
                  onClick={() => move(index, index + 1)}
                >
                  <ArrowDown className="size-5" aria-hidden="true" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={words.removeSlide(index + 1)}
                  disabled={files.length === 1}
                  onClick={() => setFiles(files.filter((one) => one !== file))}
                >
                  <Trash2 className="size-5" aria-hidden="true" />
                </Button>
              </li>
            ))}
          </ol>
          <Button
            size="profile"
            pending={save.isPending}
            onClick={() => save.mutate()}
          >
            {words.save}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
