"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { useFail } from "@/features/interactions/api";
import { SMALL_DIALOG } from "@/features/profile/ConfirmDialog";
import { useT } from "@/shared/i18n/LocaleProvider";
import { Button } from "@/shared/ui/button";
import { Dialog, DialogContent } from "@/shared/ui/dialog";
import { showToast } from "@/shared/ui/toast";
import { refreshOwnPosts, useEditOptions, type Post } from "./api";
import { Thumb } from "./Thumb";

// Қисми намоёни акс дар тӯри профил (R-194). Файл иваз намешавад, танҳо ҷойи он.
export function GridCoverDialog({
  post,
  onClose,
}: {
  post: Post;
  onClose: () => void;
}) {
  const t = useT();
  const words = t.postTools;
  const client = useQueryClient();
  const edit = useEditOptions(post.id);
  const fail = useFail();
  const [grid, setGrid] = useState(post.grid ?? { x: 50, y: 50 });
  const range = (axis: "x" | "y", label: string) => (
    <label className="flex flex-col gap-1 text-sm">
      {label}
      <input
        type="range"
        min={0}
        max={100}
        value={grid[axis]}
        className="h-11 accent-primary"
        onChange={(event) =>
          setGrid({ ...grid, [axis]: Number(event.target.value) })
        }
      />
    </label>
  );
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent title={words.grid} className={SMALL_DIALOG}>
        <div className="flex flex-col gap-3 p-5">
          <p className="text-sm text-muted">{words.gridHint}</p>
          <Thumb
            media={post.media[0]}
            grid={grid}
            className="mx-auto aspect-3/4 w-44 rounded-md"
          />
          {range("x", words.gridX)}
          {range("y", words.gridY)}
          <Button
            size="profile"
            pending={edit.isPending}
            onClick={() =>
              edit.mutate(
                { grid },
                {
                  onSuccess() {
                    showToast(words.saved);
                    onClose();
                    return refreshOwnPosts(client);
                  },
                  onError: fail,
                },
              )
            }
          >
            {words.save}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
