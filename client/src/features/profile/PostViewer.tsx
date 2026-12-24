"use client";

import { cn } from "cn";
import { ChevronLeft, ChevronRight, Ellipsis, Heart, X } from "lucide-react";
import { Dialog } from "radix-ui";
import { useState } from "react";
import { formatDate } from "@/shared/i18n/dates";
import { useMe } from "@/features/auth/session";
import { useLocale, useT } from "@/shared/i18n/LocaleProvider";
import { Avatar } from "@/shared/ui/Avatar";
import { Button } from "@/shared/ui/button";
import { Menu, MenuContent, MenuItem, MenuTrigger } from "@/shared/ui/menu";
import { formatCount } from "./format";
import { useLike, usePin, type ContentItem, type Profile } from "./useProfile";

// Пост ё Reel болои профил: дар компютер файл дар чап ва матн дар рост, дар телефон аз боло ба поён.
export function PostViewer({
  item,
  profile,
  onClose,
}: {
  item: ContentItem;
  profile: Profile;
  onClose: () => void;
}) {
  const t = useT();
  const { locale } = useLocale();
  const { timeZone } = useMe();
  const like = useLike();
  const pin = usePin(profile.id);
  const { username } = profile;
  return (
    <Dialog.Root open onOpenChange={(open) => !open && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/65" />
        <Dialog.Content
          aria-describedby={undefined}
          className="fixed inset-0 z-50 flex flex-col overflow-y-auto bg-popover md:inset-auto md:top-1/2 md:left-1/2 md:h-[min(720px,calc(100dvh-48px))] md:w-[min(1080px,calc(100vw-48px))] md:-translate-x-1/2 md:-translate-y-1/2 md:flex-row md:overflow-hidden md:rounded-2xl"
        >
          <Dialog.Title className="sr-only">
            {t.profile.postBy(username)}
          </Dialog.Title>
          <Gallery key={item.id} item={item} username={username} />
          <div className="flex min-w-0 flex-col md:w-90 md:shrink-0 md:border-l md:border-line">
            <div className="flex items-center gap-3 border-b border-line py-2 pr-2 pl-4 max-md:order-first">
              <Avatar
                name={username}
                mediaId={profile.avatarMediaId}
                className="size-8 text-sm"
              />
              <p className="min-w-0 flex-1 truncate text-sm font-semibold">
                {username}
              </p>
              {profile.isOwner && (
                <Menu>
                  <MenuTrigger asChild>
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={t.profile.options}
                      disabled={pin.isPending}
                    >
                      <Ellipsis aria-hidden="true" />
                    </Button>
                  </MenuTrigger>
                  <MenuContent align="end">
                    <MenuItem onSelect={() => pin.mutate(item)}>
                      {item.pinned ? t.profile.unpin : t.profile.pin}
                    </MenuItem>
                  </MenuContent>
                </Menu>
              )}
              <Dialog.Close asChild>
                <Button variant="ghost" size="icon" aria-label={t.common.close}>
                  <X aria-hidden="true" />
                </Button>
              </Dialog.Close>
            </div>
            <div className="flex-1 p-4 text-sm md:overflow-y-auto">
              {item.caption && (
                <p className="break-words whitespace-pre-line">
                  <span className="font-semibold">{username}</span>{" "}
                  {item.caption}
                </p>
              )}
            </div>
            <div className="border-t border-line p-4 text-sm">
              {item.kind === "posts" && (
                <div className="-mt-2 -ml-2.5 flex items-center">
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={item.liked ? t.profile.unlike : t.profile.like}
                    aria-pressed={item.liked}
                    disabled={like.isPending}
                    className="disabled:opacity-100"
                    onClick={() => like.mutate(item)}
                  >
                    <Heart
                      aria-hidden="true"
                      className={cn(
                        "size-6",
                        item.liked && "fill-badge text-badge",
                      )}
                    />
                  </Button>
                  <p className="font-semibold">
                    {t.profile.likes(
                      item.likeCount ?? 0,
                      formatCount(item.likeCount ?? 0, locale),
                    )}
                  </p>
                </div>
              )}
              <time dateTime={item.createdAt} className="text-xs text-muted">
                {formatDate(new Date(item.createdAt), locale, timeZone)}
              </time>
            </div>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function Gallery({ item, username }: { item: ContentItem; username: string }) {
  const t = useT();
  const [index, setIndex] = useState(0);
  const { media } = item;
  const file = media[index];
  const arrow =
    "absolute top-1/2 -translate-y-1/2 bg-black/55 text-white hover:bg-black/75";
  return (
    <div className="relative flex min-h-60 min-w-0 flex-1 items-center justify-center bg-black max-md:flex-none">
      {file?.mimeType.startsWith("video/") ? (
        <video
          key={file.id}
          src={file.url}
          controls
          autoPlay
          playsInline
          className="max-h-[70dvh] w-full object-contain md:h-full md:max-h-none"
        />
      ) : (
        file && (
          <img
            key={file.id}
            src={file.url}
            alt={item.caption || t.profile.postBy(username)}
            className="max-h-[70dvh] w-full object-contain md:h-full md:max-h-none"
          />
        )
      )}
      {index > 0 && (
        <Button
          size="icon"
          variant="ghost"
          aria-label={t.profile.previous}
          className={cn(arrow, "left-2")}
          onClick={() => setIndex(index - 1)}
        >
          <ChevronLeft aria-hidden="true" />
        </Button>
      )}
      {index < media.length - 1 && (
        <Button
          size="icon"
          variant="ghost"
          aria-label={t.profile.next}
          className={cn(arrow, "right-2")}
          onClick={() => setIndex(index + 1)}
        >
          <ChevronRight aria-hidden="true" />
        </Button>
      )}
      {media.length > 1 && (
        <span className="absolute top-3 right-3 rounded-full bg-black/60 px-2.5 py-1 text-xs text-white">
          {index + 1}/{media.length}
        </span>
      )}
    </div>
  );
}
