"use client";

import { Ellipsis } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useArchivePost, usePostSettings } from "@/features/interactions/api";
import { useCopyLink } from "@/features/interactions/copyLink";
import { patchPost } from "@/features/interactions/patchPost";
import { usePin } from "@/features/profile/useProfile";
import { useT } from "@/shared/i18n/LocaleProvider";
import { Button } from "@/shared/ui/button";
import { Menu, MenuContent, MenuItem, MenuTrigger } from "@/shared/ui/menu";
import { showToast } from "@/shared/ui/toast";
import { useQueryClient } from "@tanstack/react-query";
import type { Post } from "./api";
import { DeletePost } from "./DeletePost";
import { EditCaption } from "./EditCaption";

export function OwnPostMenu({ post }: { post: Post }) {
  const t = useT();
  const router = useRouter();
  const client = useQueryClient();
  const [dialog, setDialog] = useState<"edit" | "delete" | null>(null);
  const settings = usePostSettings(post.id);
  const archive = useArchivePost(post.id);
  const pin = usePin(post.authorId);
  const link = useCopyLink(post.id);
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
        <MenuContent align="end" className="w-72">
          {state !== "ARCHIVED" && (
            <MenuItem onSelect={() => setDialog("edit")}>
              {t.posts.edit}
            </MenuItem>
          )}
          {published && (
            <>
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
              <MenuItem onSelect={link.copy}>
                {t.interactions.copyLink}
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
          <MenuItem
            className="text-danger-ink"
            onSelect={() => setDialog("delete")}
          >
            {t.posts.remove}
          </MenuItem>
          <MenuItem>{t.interactions.cancel}</MenuItem>
        </MenuContent>
      </Menu>
      {link.dialog}
      {dialog === "edit" && <EditCaption post={post} onClose={close} />}
      {dialog === "delete" && (
        <DeletePost
          id={id}
          onClose={close}
          onDeleted={() => router.replace(`/${post.author.username}`)}
        />
      )}
    </>
  );
}
