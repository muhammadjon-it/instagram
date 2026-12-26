"use client";

import { useQueryClient } from "@tanstack/react-query";
import { Ellipsis } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { postPath, type Post } from "@/features/posts/api";
import {
  useFollow,
  useProfile,
  useRestrict,
} from "@/features/profile/useProfile";
import { useQuickFollow } from "@/features/explore/useSuggestions";
import { downloadReel, useNote, type Reel } from "@/features/reels/api";
import { remixReel } from "@/features/reels/create/reelStore";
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
import { startProgress } from "@/shared/ui/NavProgress";
import { AboutDialog } from "./AboutDialog";
import { useHidePost, useSavePost } from "./api";
import { useCopyLink } from "./copyLink";
import { dropAuthor } from "./patchPost";
import { ReportDialog } from "./ReportDialog";
import { ShareDialog } from "./SharePost";

type Props = { post: Post; inFeed?: boolean; triggerClassName?: string };

// Менюи пости дигарон. Амалҳо дар ин ҷо меистанд, зеро мӯҳтавои меню баъди интихоб аз саҳифа меравад.
export function PostMenu({ post, inFeed = false, triggerClassName }: Props) {
  const t = useT();
  const client = useQueryClient();
  const [dialog, setDialog] = useState<"report" | "about" | "share" | null>(
    null,
  );
  const follow = useFollow();
  const quick = useQuickFollow();
  const restrict = useRestrict();
  const hide = useHidePost(post.id);
  const save = useSavePost(post);
  const link = useCopyLink(postPath(post));
  const close = () => setDialog(null);
  const { authorId } = post;
  // Хаторо худи дархост нишон медиҳад, обуна ва постҳо мемонанд.
  // Пости тавсияшуда дар ҷояш мемонад.
  const unfollow = () =>
    post.suggested
      ? quick({ id: authorId, followStatus: post.followStatus ?? null })
      : follow.mutateAsync({ id: authorId, follow: false }).then(
          () => {
            dropAuthor(client, authorId);
            client.invalidateQueries({ queryKey: ["stories", "bar"] });
          },
          () => {},
        );
  const mute = (mutedPosts: boolean) =>
    restrict.mutateAsync({ id: authorId, mutedPosts }).then(
      () => {
        if (!mutedPosts) return client.removeQueries({ queryKey: ["feed"] });
        dropAuthor(client, authorId);
        showToast(t.interactions.muted);
      },
      () => {},
    );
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
            <Ellipsis aria-hidden="true" />
          </Button>
        </MenuTrigger>
        <MenuContent label={t.posts.options}>
          <MenuItem
            className="font-bold text-danger-ink"
            onSelect={() => setDialog("report")}
          >
            {t.interactions.report}
          </MenuItem>
          {post.reel && <TasteItems reel={post as Reel} />}
          <AuthorItems
            post={post}
            inFeed={inFeed}
            onUnfollow={unfollow}
            onMute={mute}
          />
          <MenuItem
            onSelect={() =>
              hide.mutate(true, {
                // Дар плеери Reels ҷавобро ReelNote медиҳад.
                onSuccess: () =>
                  !inFeed && !post.reel && showToast(t.interactions.hidden),
              })
            }
          >
            {post.suggested ? t.explore.notInterested : t.interactions.hide}
          </MenuItem>
          {inFeed && <GoToPost post={post} />}
          {post.reel && (
            <>
              <MenuItem onSelect={save}>
                {post.viewer.saved
                  ? t.interactions.removeSaved
                  : t.interactions.save}
              </MenuItem>
              {post.reel.canRemix && (
                <MenuItem onSelect={() => remixReel(post as Reel)}>
                  {t.reels.remix}
                </MenuItem>
              )}
              {post.reel.canDownload && (
                <MenuItem onSelect={() => downloadReel(post.id)}>
                  {t.reels.download}
                </MenuItem>
              )}
            </>
          )}
          <MenuItem onSelect={() => openComposer(post)}>
            {t.stories.addToStory}
          </MenuItem>
          <MenuItem onSelect={() => setDialog("share")}>
            {t.posts.share}
          </MenuItem>
          <MenuItem onSelect={link.copy}>{t.interactions.copyLink}</MenuItem>
          <MenuItem onSelect={() => setDialog("about")}>
            {t.interactions.about}
          </MenuItem>
          <MenuItem>{t.interactions.cancel}</MenuItem>
        </MenuContent>
      </Menu>
      {dialog === "share" && <ShareDialog post={post} onClose={close} />}
      {dialog === "report" && (
        <ReportDialog kind="POST" targetId={post.id} onClose={close} />
      )}
      {dialog === "about" && (
        <AboutDialog accountId={authorId} onClose={close} />
      )}
      {link.dialog}
    </>
  );
}

// Interested, Not Interested ва Don't suggest (010-AC15).
function TasteItems({ reel }: { reel: Reel }) {
  const t = useT();
  const { preference, suggest } = useNote(reel);
  return (
    <>
      <MenuItem onSelect={() => preference.mutate("INTERESTED")}>
        {t.reels.interested}
      </MenuItem>
      <MenuItem onSelect={() => preference.mutate("NOT_INTERESTED")}>
        {t.reels.notInterested}
      </MenuItem>
      <MenuItem onSelect={() => suggest.mutate(false)}>
        {t.reels.noSuggest}
      </MenuItem>
    </>
  );
}

function GoToPost({ post }: { post: Post }) {
  const t = useT();
  const router = useRouter();
  return (
    <MenuItem
      onSelect={() => {
        if (!navigator.onLine) return;
        startProgress(postPath(post));
        router.push(postPath(post));
      }}
    >
      {t.interactions.goToPost}
    </MenuItem>
  );
}

// Профил танҳо ҳангоми кушодани меню пурсида мешавад. То ҷавоби он муаллифи лента обуна ҳисоб мешавад, ғайр аз тавсияҳо.
function AuthorItems({
  post,
  inFeed,
  onUnfollow,
  onMute,
}: Props & { onUnfollow: () => void; onMute: (muted: boolean) => void }) {
  const t = useT();
  const { data: profile } = useProfile(post.author.username);
  const following = profile
    ? profile.followStatus === "ACCEPTED"
    : inFeed && !post.suggested;
  const muted = profile?.restriction?.mutedPosts ?? false;
  return (
    <>
      {following && (
        <MenuItem className="text-danger-ink" onSelect={onUnfollow}>
          {t.interactions.unfollow}
        </MenuItem>
      )}
      {(following || muted) && (
        <MenuItem onSelect={() => onMute(!muted)}>
          {muted ? t.interactions.unmute : t.interactions.mute}
        </MenuItem>
      )}
    </>
  );
}
