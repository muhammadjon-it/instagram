"use client";

import { Ellipsis } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { useMe } from "@/features/auth/session";
import { useArchivePost, usePostSettings } from "@/features/interactions/api";
import { useCopyLink } from "@/features/interactions/copyLink";
import { ShareDialog } from "@/features/interactions/SharePost";
import { patchPost } from "@/features/interactions/patchPost";
import { usePin } from "@/features/profile/useProfile";
import type { Reel } from "@/features/reels/api";
import { CoverDialog } from "@/features/reels/CoverDialog";
import { OwnReelItems } from "@/features/reels/OwnReelItems";
import { ReelSubtitlesDialog } from "@/features/reels/Subtitles";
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
import { ConfirmDialog } from "@/features/profile/ConfirmDialog";
import { postPath, useEditOptions, usePublishNow, type Post } from "./api";
import { DeletePost } from "./DeletePost";
import { EditCaption } from "./EditCaption";
import { GridCoverDialog } from "./GridCoverDialog";
import { SlidesDialog } from "./SlidesDialog";
import { OptionsDialog } from "./options/OptionsDialog";
import { useFail } from "@/features/interactions/api";

// onDeleted: аз равзана ба саҳифаи дигар гузаштан лозим нест.
export function OwnPostMenu({
  post,
  onDeleted,
  triggerClassName,
  children,
}: {
  post: Post;
  onDeleted?: () => void;
  triggerClassName?: string;
  children?: ReactNode; // бандҳои иловагии плеери Reels
}) {
  const path = postPath(post);
  const onPage = usePathname() === path;
  const isBusiness = useMe().accountType === "BUSINESS";
  const t = useT();
  const router = useRouter();
  const client = useQueryClient();
  const [dialog, setDialog] = useState<
    | "edit"
    | "options"
    | "delete"
    | "share"
    | "cover"
    | "subtitles"
    | "slides"
    | "grid"
    | "reposts"
    | null
  >(null);
  const settings = usePostSettings(post.id);
  const options = useEditOptions(post.id);
  const publish = usePublishNow(post.id);
  const fail = useFail();
  const archive = useArchivePost(post.id);
  const pin = usePin(post.authorId);
  const link = useCopyLink(path);
  const close = () => setDialog(null);
  const { id, state, pinned, likesHidden, commentsOff } = post;
  const published = state === "PUBLISHED";
  const go = (to: string) => {
    if (!navigator.onLine) return;
    startProgress(to);
    router.push(to);
  };
  return (
    <>
      <Menu>
        <MenuTrigger asChild>
          <Button
            variant="ghost"
            size="icon"
            className={triggerClassName}
            aria-label={t.posts.options}
          >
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
          {post.media.length > 0 && state !== "FAILED" && (
            <MenuItem onSelect={() => setDialog("options")}>
              {t.options.title}
            </MenuItem>
          )}
          {post.kind === "POST" &&
            post.media.length > 1 &&
            state !== "FAILED" &&
            state !== "PROCESSING" && (
              <MenuItem onSelect={() => setDialog("slides")}>
                {t.postTools.slides}
              </MenuItem>
            )}
          {published && post.media.length > 0 && (
            <MenuItem onSelect={() => setDialog("grid")}>
              {t.postTools.grid}
            </MenuItem>
          )}
          {published && (
            <MenuItem
              onSelect={() =>
                post.repostsOff
                  ? options.mutate({ repostsOff: false }, { onError: fail })
                  : setDialog("reposts")
              }
            >
              {post.repostsOff
                ? t.postTools.allowReposts
                : t.postTools.takeReposts}
            </MenuItem>
          )}
          {state === "SCHEDULED" && (
            <MenuItem
              onSelect={() => publish.mutate(undefined, { onError: fail })}
            >
              {t.options.publishNow}
            </MenuItem>
          )}
          {isBusiness && (published || state === "ARCHIVED") && (
            <MenuItem onSelect={() => go(`/business/posts/${id}`)}>
              {t.business.insights}
            </MenuItem>
          )}
          {published && post.reel && (
            <MenuItem onSelect={() => setDialog("cover")}>
              {t.reels.changeCover}
            </MenuItem>
          )}
          {published && (
            <>
              {onPage || (
                <MenuItem onSelect={() => go(path)}>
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
                    {
                      ...post,
                      kind: post.kind === "REEL" ? "reels" : "posts",
                      likeCount: undefined,
                    },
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
              {post.reel && (
                <OwnReelItems
                  reel={post as Reel}
                  onSubtitles={() => setDialog("subtitles")}
                />
              )}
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
          {children}
          <MenuItem>{t.interactions.cancel}</MenuItem>
        </MenuContent>
      </Menu>
      {link.dialog}
      {dialog === "share" && <ShareDialog post={post} onClose={close} />}
      {dialog === "cover" && (
        <CoverDialog reel={post as Reel} onClose={close} />
      )}
      {dialog === "subtitles" && (
        <ReelSubtitlesDialog reel={post as Reel} onClose={close} />
      )}
      {dialog === "slides" && <SlidesDialog post={post} onClose={close} />}
      {dialog === "grid" && <GridCoverDialog post={post} onClose={close} />}
      {dialog === "reposts" && (
        <ConfirmDialog
          title={t.postTools.takeTitle}
          text={t.postTools.takeHint}
          action={t.postTools.takeReposts}
          danger
          pending={options.isPending}
          onClose={close}
          onConfirm={() =>
            options.mutate(
              { repostsOff: true },
              {
                onSuccess() {
                  showToast(t.postTools.saved);
                  close();
                },
                onError: fail,
              },
            )
          }
        />
      )}
      {dialog === "options" && <OptionsDialog post={post} onClose={close} />}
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
