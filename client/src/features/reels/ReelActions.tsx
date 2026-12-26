"use client";

import { cn } from "cn";
import { Bookmark, Heart, MessageCircle, Music2 } from "lucide-react";
import { useState, type ComponentProps, type ReactNode } from "react";
import { useMe } from "@/features/auth/session";
import {
  useLikePost,
  useSavePost,
  useToggleRepost,
} from "@/features/interactions/api";
import { LikersDialog } from "@/features/interactions/LikersDialog";
import { PostMenu } from "@/features/interactions/PostMenu";
import { RepostIcon } from "@/features/interactions/RepostIcon";
import { ShareDialog } from "@/features/interactions/SharePost";
import { OwnPostMenu } from "@/features/posts/OwnPostMenu";
import { formatCount } from "@/features/profile/format";
import { MessagesIcon } from "@/features/shell/NavIcons";
import { useLocale, useT } from "@/shared/i18n/LocaleProvider";
import { Avatar } from "@/shared/ui/Avatar";
import { SafeLink } from "@/shared/ui/SafeLink";
import type { Reel } from "./api";
import { audioTitle } from "./audioTitle";
import { PlayerItems } from "./PlayerItems";
import { markGone } from "./store";

// Дар компютер дар рости видео бо ранги матн, дар телефон болои видео бо сафед. Қадам 64px (DESIGN-TZ).
export const ICON_BUTTON =
  "flex size-11 items-center justify-center rounded-full text-white drop-shadow-md hover:opacity-70 disabled:opacity-50 md:text-ink md:drop-shadow-none";

function Action({
  children,
  count,
  countLabel,
  onCount,
  ...props
}: Omit<ComponentProps<"button">, "children"> & {
  children: ReactNode;
  count?: string | null;
  countLabel?: string;
  onCount?: () => void;
}) {
  const text =
    "text-xs font-semibold text-white drop-shadow-md md:font-normal md:text-ink md:drop-shadow-none";
  return (
    <div className="flex h-16 flex-col items-center">
      <button type="button" className={ICON_BUTTON} {...props}>
        {children}
      </button>
      {count &&
        (onCount ? (
          <button
            type="button"
            aria-haspopup="dialog"
            aria-label={countLabel}
            className={cn(text, "-mt-1 min-w-8 px-1")}
            onClick={onCount}
          >
            {count}
          </button>
        ) : (
          <span
            className={cn(text, "-mt-1")}
            role="img"
            aria-label={countLabel}
          >
            {count}
          </span>
        ))}
    </div>
  );
}

export function ReelActions({
  reel,
  onComments,
}: {
  reel: Reel;
  onComments: () => void;
}) {
  const t = useT();
  const me = useMe();
  const { locale } = useLocale();
  const like = useLikePost(reel);
  const save = useSavePost(reel);
  const repost = useToggleRepost(reel);
  const [dialog, setDialog] = useState<"likers" | "share" | null>(null);
  const close = () => setDialog(null);
  const { likeCount, commentCount, repostCount, shareCount } = reel;
  const { liked, saved, reposted } = reel.viewer;
  const { audio } = reel.reel;
  const published = reel.state === "PUBLISHED";
  const count = (value: number | null) =>
    value ? formatCount(value, locale) : null;
  const likes = count(likeCount);
  const own = reel.authorId === me.id;
  return (
    <div className="flex flex-col items-center">
      {published && (
        <>
          <Action
            aria-label={t.interactions.like}
            aria-pressed={liked}
            count={likes}
            countLabel={likes ? t.profile.likes(likeCount!, likes) : undefined}
            onCount={() => setDialog("likers")}
            onClick={like}
          >
            <Heart
              aria-hidden="true"
              className={cn("size-6", liked && "fill-badge text-badge")}
            />
          </Action>
          <Action
            aria-label={t.interactions.comments}
            aria-haspopup="dialog"
            count={count(commentCount)}
            countLabel={t.interactions.allComments(
              formatCount(commentCount ?? 0, locale),
            )}
            onCount={onComments}
            onClick={onComments}
          >
            <MessageCircle aria-hidden="true" className="size-6 -scale-x-100" />
          </Action>
          {reel.canRepost && (
            <Action
              aria-label={t.interactions.repost}
              aria-pressed={reposted}
              disabled={repost.pending}
              count={count(repostCount)}
              countLabel={`${t.interactions.repost}: ${repostCount}`}
              onClick={repost.toggle}
            >
              <RepostIcon checked={reposted} />
            </Action>
          )}
          <Action
            aria-label={t.posts.share}
            aria-haspopup="dialog"
            count={count(shareCount)}
            countLabel={t.direct.share.count(formatCount(shareCount, locale))}
            onClick={() => setDialog("share")}
          >
            <MessagesIcon />
          </Action>
          <Action
            aria-label={t.interactions.save}
            aria-pressed={saved}
            onClick={save}
          >
            <Bookmark
              aria-hidden="true"
              className={cn("size-6", saved && "fill-current")}
            />
          </Action>
        </>
      )}
      <div className="flex h-16 flex-col items-center">
        {own ? (
          <OwnPostMenu
            post={reel}
            triggerClassName={ICON_BUTTON}
            onDeleted={() => markGone(reel.id)}
          >
            <PlayerItems reel={reel} />
          </OwnPostMenu>
        ) : (
          <PostMenu post={reel} triggerClassName={ICON_BUTTON}>
            <PlayerItems reel={reel} />
          </PostMenu>
        )}
      </div>
      {audio && (
        <SafeLink
          href={`/audio/${audio.id}`}
          aria-label={t.reels.openAudio(audioTitle(t, audio))}
          className="mb-2 flex size-8 items-center justify-center overflow-hidden rounded-lg border-2 border-white bg-black/60 text-white md:size-6.5 md:rounded-md md:border md:border-ink"
        >
          {audio.owner ? (
            <Avatar
              name={audio.owner.username}
              mediaId={audio.owner.avatarMediaId}
              className="size-full rounded-none text-xs"
            />
          ) : (
            <Music2 className="size-4" aria-hidden="true" />
          )}
        </SafeLink>
      )}
      {dialog === "share" && <ShareDialog post={reel} onClose={close} />}
      {dialog === "likers" && <LikersDialog postId={reel.id} onClose={close} />}
    </div>
  );
}
