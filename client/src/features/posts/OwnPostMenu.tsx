"use client";

import { Ellipsis } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { useArchivePost, usePostSettings } from "@/features/interactions/api";
import { useCopyLink } from "@/features/interactions/copyLink";
import { ShareDialog } from "@/features/interactions/SharePost";
import { patchPost } from "@/features/interactions/patchPost";
import { usePin } from "@/features/profile/useProfile";
import { openComposer } from "@/features/stories/composerStore";
import { useT } from "@/shared/i18n/LocaleProvider";
import { Button } from "@/shared/ui/button";
import {
  Menu,
  MenuContent,
  MenuItem,
  MenuTrigger,
} from "@/shared/ui/action-menu";
import { showToast } from "@/shared/ui/toast";
import { useQueryClient } from "@tanstack/react-query";
import { startProgress } from "@/shared/ui/NavProgress";
import type { Post } from "./api";
import { DeletePost } from "./DeletePost";
import { EditCaption } from "./EditCaption";

// onDeleted: аз равзана ба саҳифаи дигар гузаштан лозим нест.
export function OwnPostMenu({
  post,
  onDeleted,
}: {
  post: Post;
  onDeleted?: () => void;
}) {
  const onPage = usePathname() === `/p/${post.id}`;
  const t = useT();
  const router = useRouter();
  const client = useQueryClient();
  const [dialog, setDialog] = useState<"edit" | "delete" | "share" | null>(
    null,
  );
  const settings = usePostSettings(post.id);
  const archive = useArchivePost(post.id);
  const pin = usePin(post.authorId);
  const link = useCopyLink(`/p/${post.id}`);
  const close = () => setDialog(null);
  const { id, state, pinned, likesHidden, commentsOff } = post;
  const published = state === "PUBLISHED";
  return (
    <>
      <Menu>
        <MenuTrigger asChild>
          <Button variant="ghost" size="icon" aria-label={t.posts.options}>
            <Ellipsis aria-hidden />
          </Button>
        </MenuTrigger>
        <MenuContent label={t.posts.options}>
          <MenuItem
            className="font-bold text-danger-ink"
            onSelect={() => setDialog("delete")}
          >
            {t.posts.remove}
          </MenuItem>
          {state !== "ARCHIVED" && (
            <MenuItem onSelect={() => setDialog("edit")}>
              {t.posts.edit}
            </MenuItem>
          )}
          {published && (
            <>
              {onPage || (
                <MenuItem
                  onSelect={() => {
                    if (!navigator.onLine) return;
                    startProgress(`/p/${id}`);
                    router.push(`/p/${id}`);
                  }}
                >
                  {t.interactions.goToPost}
                </MenuItem>
              )}
              <MenuItem onSelect={() => openComposer(post)}>
                {t.stories.addToStory}
              </MenuItem>
              <MenuItem onSelect={() => setDialog("share")}>
                {t.posts.share}
              </MenuItem>
              <MenuItem onSelect={link.copy}>
                {t.interactions.copyLink}
              </MenuItem>
              <MenuItem
                onSelect={() =>
                  pin.mutate(
                    { ...post, kind: "posts", likeCount: undefined },
                    {
                      onSuccess: () =>
                        patchPost(client, id, (old) => ({
                          ...old,
                          pinned: !pinned,
                        })),
                    },
                  )
                }
              >
                {pinned ? t.profile.unpin : t.profile.pin}
              </MenuItem>
              <MenuItem
                onSelect={() => settings.mutate({ likesHidden: !likesHidden })}
              >
                {likesHidden
                  ? t.interactions.showLikes
                  : t.interactions.hideLikes}
              </MenuItem>
              <MenuItem
                onSelect={() => settings.mutate({ commentsOff: !commentsOff })}
              >
                {commentsOff
                  ? t.interactions.turnCommentsOn
                  : t.interactions.turnCommentsOff}
              </MenuItem>
              <MenuItem
                onSelect={() =>
                  archive.mutate(true, {
                    onSuccess: () => showToast(t.interactions.archived),
                  })
                }
              >
                {t.interactions.archive}
              </MenuItem>
            </>
          )}
          {state === "ARCHIVED" && (
            <MenuItem
              onSelect={() =>
                archive.mutate(false, {
                  onSuccess: () => showToast(t.interactions.restored),
                })
              }
            >
              {t.interactions.restore}
            </MenuItem>
          )}
          <MenuItem>{t.interactions.cancel}</MenuItem>
        </MenuContent>
      </Menu>
      {link.dialog}
      {dialog === "share" && <ShareDialog postId={id} onClose={close} />}
      {dialog === "edit" && <EditCaption post={post} onClose={close} />}
      {dialog === "delete" && (
        <DeletePost
          id={id}
          onClose={close}
          onDeleted={
            onDeleted ??
            (() => {
              startProgress(`/${post.author.username}`);
              router.replace(`/${post.author.username}`);
            })
          }
        />
      )}
    </>
  );
}
