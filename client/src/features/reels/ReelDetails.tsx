"use client";

import { Blend, Music2, Users } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useMe } from "@/features/auth/session";
import { RepostBubble } from "@/features/interactions/RepostBubble";
import { splitCaption } from "@/features/posts/captionText";
import {
  AiLabel,
  CoAuthors,
  CollabInvite,
} from "@/features/posts/options/Collab";
import { useFollow } from "@/features/profile/useProfile";
import { AuthorAvatar } from "@/features/stories/AuthorAvatar";
import { useT } from "@/shared/i18n/LocaleProvider";
import { SafeLink } from "@/shared/ui/SafeLink";
import type { Reel } from "./api";
import { audioTitle } from "./audioTitle";
import { TrialPanel } from "./TrialPanel";

// Аватар, Follow, тавсиф. Дар телефон болои видео, матн сафед. Дар компютер дар чапи видео бо ранги матн (beside).
export function ReelDetails({ reel }: { reel: Reel }) {
  const t = useT();
  const { author, caption, friends } = reel;
  const { audio, audioLost, remixOf } = reel.reel;
  const names = friends?.people.map((person) => person.username);
  const row = "flex min-h-6 max-w-full items-center gap-1.5 self-start";
  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 flex flex-col gap-2 bg-linear-to-t from-black/75 via-black/35 to-transparent px-4 pt-20 pb-7 text-sm text-white max-md:pr-16 max-md:pb-27 md:rounded-b-lg md:pr-16 beside:right-full beside:left-auto beside:w-[min(320px,50cqw-50%)] beside:bg-none beside:pr-6 beside:pb-4 beside:pl-4 beside:text-ink [&>*]:pointer-events-auto">
      {/* Бознашри худам дар компютер ҳам болои видео мемонад. */}
      <RepostBubble
        post={reel}
        className="beside:absolute beside:bottom-4 beside:left-full beside:ml-4"
      />
      {names?.[0] && (
        <p className={row}>
          <Users className="size-4 shrink-0" aria-hidden="true" />
          <span className="truncate">
            {friends!.count > 1
              ? t.reels.friendsMany(names[0], friends!.count - 1)
              : t.reels.friendsOne(names[0])}
          </span>
        </p>
      )}
      <div className="flex max-w-full items-center gap-2 self-start">
        <AuthorAvatar author={author} />
        <SafeLink
          href={`/${author.username}`}
          className="min-w-0 truncate font-semibold"
        >
          {author.username}
        </SafeLink>
        <CoAuthors post={reel} />
        <Follow reel={reel} />
      </div>
      <div className="text-ink empty:hidden">
        <CollabInvite post={reel} />
      </div>
      <TrialPanel reel={reel} />
      {reel.aiLabel && <AiLabel className="self-start text-xs" />}
      {caption && <Text key={reel.id} text={caption} />}
      {remixOf && (
        <SafeLink href={`/reels/${remixOf.id}`} className={row}>
          <Blend className="size-4 shrink-0" aria-hidden="true" />
          <span className="truncate">
            {t.reels.remixOf(remixOf.author.username)}
          </span>
        </SafeLink>
      )}
      {audio ? (
        // Дар компютер садо бо расмчаи худ дар зери тугмаҳо аст (ReelActions.tsx).
        <SafeLink
          href={`/audio/${audio.id}`}
          className={`${row} beside:hidden`}
        >
          <Music2 className="size-3.5 shrink-0" aria-hidden="true" />
          <span className="truncate">{audioTitle(t, audio)}</span>
        </SafeLink>
      ) : (
        audioLost && (
          <p className={row}>
            <Music2 className="size-3.5 shrink-0" aria-hidden="true" />
            {t.reels.audioLost}
          </p>
        )
      )}
    </div>
  );
}

function Follow({ reel }: { reel: Reel }) {
  const t = useT();
  const me = useMe();
  const follow = useFollow();
  const { followStatus: status } = reel.author;
  if (reel.authorId === me.id) return null;
  return (
    <button
      type="button"
      disabled={follow.isPending}
      aria-busy={follow.isPending}
      onClick={() =>
        follow.mutate({
          id: reel.authorId,
          follow: !status,
          fromPostId: reel.id,
        })
      }
      className="h-8 shrink-0 rounded-lg border border-white/60 px-3 text-sm font-semibold hover:bg-white/15 disabled:opacity-60 beside:border-0 beside:px-1 beside:text-link beside:hover:bg-transparent beside:hover:opacity-70"
    >
      {status === "ACCEPTED"
        ? t.profile.followed
        : status === "PENDING"
          ? t.profile.requested
          : t.profile.follow}
    </button>
  );
}

// Ду сатр ва «бештар», баъди кушодан матни дароз дар дохил ҳаракат мекунад.
function Text({ text }: { text: string }) {
  const t = useT();
  const ref = useRef<HTMLParagraphElement>(null);
  const [open, setOpen] = useState(false);
  const [long, setLong] = useState(false);
  useEffect(() => {
    const element = ref.current;
    if (!element || open) return;
    const observer = new ResizeObserver(() =>
      setLong(element.scrollHeight > element.clientHeight + 1),
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, [open, text]);
  return (
    <div className="w-full">
      <p
        ref={ref}
        className={`break-words whitespace-pre-line ${open ? "max-h-[40dvh] overflow-y-auto overscroll-contain" : "line-clamp-2"}`}
      >
        {splitCaption(text).map((part, i) =>
          part.href ? (
            <SafeLink key={i} href={part.href} className="font-semibold">
              {part.text}
            </SafeLink>
          ) : (
            part.text
          ),
        )}
      </p>
      {(long || open) && (
        <button
          type="button"
          aria-expanded={open}
          className="min-h-6 text-white/80 beside:text-muted"
          onClick={() => setOpen(!open)}
        >
          {open ? t.posts.less : t.posts.more}
        </button>
      )}
    </div>
  );
}
