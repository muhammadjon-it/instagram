"use client";

import { cn } from "cn";
import { Images, Play } from "lucide-react";
import type { ReactNode } from "react";
import { useMe } from "@/features/auth/session";
import { postPath } from "@/features/posts/api";
import { LiveBadge } from "@/features/live/LiveBadge";
import { Thumb } from "@/features/posts/Thumb";
import { openViewer } from "@/features/stories/viewerStore";
import { useT } from "@/shared/i18n/LocaleProvider";
import { Avatar } from "@/shared/ui/Avatar";
import { SafeLink } from "@/shared/ui/SafeLink";
import type { Card, Message } from "./api";

const Unavailable = ({ children }: { children: ReactNode }) => (
  <p className="max-w-59 rounded-[18px] border border-line px-4 py-3 text-sm text-muted">
    {children}
  </p>
);
const BOX = "block w-59 max-w-full overflow-hidden rounded-[18px] bg-secondary";

// Корт ҳамеша аз сервер бо ҳуқуқи ҷории бинанда меояд (009-AC26).
export function MessageCard({
  card,
  message,
}: {
  card: Card;
  message: Message;
}) {
  const t = useT();
  const me = useMe();
  if (!card.available)
    return <Unavailable>{t.direct.card[card.kind]}</Unavailable>;
  if (card.kind === "LIVE")
    return (
      <SafeLink href={`/live/${card.id}`} className={BOX}>
        <span className="flex items-center gap-3 p-3 text-sm">
          <Avatar
            name={card.author.username}
            mediaId={card.author.avatarMediaId}
            className="size-11"
          />
          <span className="min-w-0 flex-1">
            <span className="block truncate font-semibold">
              {card.author.username}
            </span>
            <span className="block truncate text-muted">
              {card.ended ? t.live.ended : (card.title ?? t.live.card)}
            </span>
          </span>
          {!card.ended && <LiveBadge />}
        </span>
      </SafeLink>
    );
  if (card.kind === "POST" || card.kind === "REEL")
    return (
      <SafeLink
        href={postPath(card)}
        aria-label={
          card.kind === "REEL"
            ? t.reels.by(card.author.username)
            : t.direct.card.openPost(card.author.username)
        }
        className={BOX}
      >
        <span className="flex h-14 items-center gap-2 px-3 text-sm font-semibold">
          <Avatar
            name={card.author.username}
            mediaId={card.author.avatarMediaId}
            className="size-8 text-sm"
          />
          <span className="truncate">{card.author.username}</span>
        </span>
        {card.media && (
          <span className="relative block">
            <Thumb
              media={card.media}
              className={cn(
                "block w-full",
                card.kind === "REEL" ? "aspect-9/16" : "aspect-4/5",
              )}
            />
            {card.media.mimeType.startsWith("video/") ? (
              <Play className="absolute top-3 right-3 size-5 fill-white text-white drop-shadow" />
            ) : (
              card.mediaCount > 1 && (
                <Images className="absolute top-3 right-3 size-5 text-white drop-shadow" />
              )
            )}
          </span>
        )}
        {card.caption && (
          <span className="line-clamp-2 p-3 text-sm break-words">
            <span className="font-semibold">{card.author.username}</span>{" "}
            {card.caption}
          </span>
        )}
      </SafeLink>
    );
  if (card.kind === "PROFILE")
    return (
      <SafeLink
        href={`/${card.username}`}
        className={BOX}
        aria-label={`${card.username} · ${t.direct.viewProfile}`}
      >
        <span className="flex items-center gap-3 p-3">
          <Avatar name={card.username} mediaId={card.avatarMediaId} />
          <span className="min-w-0 text-sm">
            <span className="block truncate font-semibold">
              {card.username}
            </span>
            <span className="block truncate text-muted">
              {card.displayName}
            </span>
          </span>
        </span>
        {card.posts.length > 0 && (
          <span className="grid grid-cols-3 gap-0.5">
            {card.posts.map((media) => (
              <Thumb
                key={media.id}
                media={media}
                className="aspect-square w-full"
              />
            ))}
          </span>
        )}
      </SafeLink>
    );
  const own = message.senderId === me.id;
  // Story-и ҳамсуҳбат ё ман бо паём: ҷавоб. Story-и шахси дигар: мубодила.
  const reply = own
    ? card.author.id !== me.id && message.body !== null
    : card.author.id === me.id;
  return (
    <div className={cn("flex flex-col gap-1", own && "items-end")}>
      <span className="px-1 text-xs text-muted">
        {reply
          ? own
            ? t.direct.card.repliedYou
            : t.direct.card.replied
          : t.direct.card.sharedStory(card.author.username)}
      </span>
      <button
        type="button"
        aria-label={t.direct.card.openStory(card.author.username)}
        onClick={() => openViewer({ kind: "story", id: card.id })}
        className={cn(
          "overflow-hidden rounded-[18px] bg-secondary",
          reply ? "w-24" : "w-40",
        )}
      >
        {card.media ? (
          <Thumb media={card.media} className="block aspect-9/16 w-full" />
        ) : (
          <span className="block p-4 text-sm">{t.direct.content.STORY}</span>
        )}
      </button>
    </div>
  );
}
