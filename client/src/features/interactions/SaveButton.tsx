"use client";

import { cn } from "cn";
import { Bookmark } from "lucide-react";
import type { Post } from "@/features/posts/api";
import { useT } from "@/shared/i18n/LocaleProvider";
import { Button } from "@/shared/ui/button";
import { useSavePost } from "./api";

export function SaveButton({ post }: { post: Post }) {
  const t = useT();
  const save = useSavePost(post);
  const { saved } = post.viewer;
  return (
    <Button
      variant="ghost"
      size="icon"
      data-action
      aria-label={t.interactions.save}
      aria-pressed={saved}
      onClick={save}
      className="ml-auto"
    >
      <Bookmark
        aria-hidden="true"
        className={cn("size-6", saved && "fill-ink")}
      />
    </Button>
  );
}
