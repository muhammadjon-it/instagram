"use client";

import { cn } from "cn";
import { Bookmark, FolderPlus } from "lucide-react";
import { useState } from "react";
import type { Post } from "@/features/posts/api";
import { useT } from "@/shared/i18n/LocaleProvider";
import { Button } from "@/shared/ui/button";
import { useSavePost } from "./api";
import { PostCollections } from "./CollectionDialog";

export function SaveButton({ post }: { post: Post }) {
  const t = useT();
  const save = useSavePost(post);
  const [open, setOpen] = useState(false);
  const { saved } = post.viewer;
  return (
    <div className="ml-auto flex">
      {saved && (
        <Button
          variant="ghost"
          size="icon"
          data-action
          aria-label={t.interactions.collections}
          onClick={() => setOpen(true)}
        >
          <FolderPlus aria-hidden="true" className="size-6" />
        </Button>
      )}
      <Button
        variant="ghost"
        size="icon"
        data-action
        aria-label={t.interactions.save}
        aria-pressed={saved}
        onClick={save}
      >
        <Bookmark
          aria-hidden="true"
          className={cn("size-6", saved && "fill-ink")}
        />
      </Button>
      {open && (
        <PostCollections postId={post.id} onClose={() => setOpen(false)} />
      )}
    </div>
  );
}
