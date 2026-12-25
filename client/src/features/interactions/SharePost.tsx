"use client";

import { useQueryClient } from "@tanstack/react-query";
import { SharePanel } from "@/features/direct/SharePanel";
import { postPath, type Post } from "@/features/posts/api";
import { openComposer } from "@/features/stories/composerStore";
import { patchPost } from "./patchPost";

export function ShareDialog({
  post,
  onClose,
}: {
  post: Post;
  onClose: () => void;
}) {
  const client = useQueryClient();
  return (
    <SharePanel
      card={{ kind: post.kind, id: post.id }}
      path={postPath(post)}
      onAddToStory={() => openComposer(post)}
      onSent={(count) =>
        patchPost(client, post.id, (old) => ({
          ...old,
          shareCount: old.shareCount + count,
        }))
      }
      onClose={onClose}
    />
  );
}
