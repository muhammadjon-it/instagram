"use client";

import { useQueryClient } from "@tanstack/react-query";
import { Ellipsis } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { useSetFavorite } from "@/features/explore/api";
import { postPath, type Post } from "@/features/posts/api";
import {
  useFollow,
  useProfile,
  useRestrict,
} from "@/features/profile/useProfile";
import { downloadReel, useNote, type Reel } from "@/features/reels/api";
import { openTemplate, remixReel } from "@/features/reels/create/reelStore";
import { openComposer } from "@/features/stories/composerStore";
import { useCollabAnswer, useOwnCollab } from "@/features/posts/options/Collab";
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
import { useFail, useHidePost, useSavePost } from "./api";
import { useCopyLink } from "./copyLink";
import { dropAuthor } from "./patchPost";
import { ReportDialog } from "./ReportDialog";
import { ShareDialog } from "./SharePost";

type Props = {
  post: Post;
  inFeed?: boolean;
  triggerClassName?: string;
  children?: ReactNode; // бандҳои иловагии плеери Reels
};

// Менюи пости дигарон. Амалҳо дар ин ҷо меистанд, зеро мӯҳтавои меню баъди интихоб аз саҳифа меравад.
export function PostMenu({
  post,
  inFeed = false,
  triggerClassName,
  children,
}: Props) {
  const t = useT();
  const client = useQueryClient();
  const [dialog, setDialog] = useState<"report" | "about" | "share" | null>(
    null,
  );
  const follow = useFollow();
  const restrict = useRestrict();
  const favorite = useSetFavorite();
  const fail = useFail();
  const hide = useHidePost(post.id);
  const save = useSavePost(post);
  const link = useCopyLink(postPath(post));
  const close = () => setDialog(null);
  const { authorId } = post;
  // Хаторо худи дархост нишон медиҳад, обуна ва постҳо мемонанд.
  const unfollow = () =>
    follow.mutateAsync({ id: authorId, follow: false }).then(
      () => {
        dropAuthor(client, authorId);
        client.invalidateQueries({ queryKey: ["stories", "bar"] });
      },
      () => {},
    );
  const collab = useOwnCollab(post);
  const leave = useCollabAnswer(post);
  const setFavorite = (on: boolean) =>
    favorite.mutate(
      { id: authorId, on },
      {
        onSuccess: () =>
          showToast(
            on ? t.explore.favorites.added : t.explore.favorites.removed,
          ),
        onError: fail,
      },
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
          <TasteItems post={post} />
          <AuthorItems
            post={post}
            onUnfollow={unfollow}
            onMute={mute}
            onFavorite={setFavorite}
          />
          <MenuItem onSelect={() => hide.mutate(true)}>
            {t.interactions.hide}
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
              {post.reel.canTemplate && (
                <MenuItem onSelect={() => openTemplate(post.id).catch(fail)}>
                  {t.reelExtras.template.use}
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
          {collab === "ACCEPTED" && (
            <MenuItem onSelect={() => leave.mutate(false)}>
              {t.options.collabLeave}
            </MenuItem>
          )}
          <MenuItem onSelect={() => setDialog("about")}>
            {t.interactions.about}
          </MenuItem>
          {children}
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

// Interested, Not Interested ва Don't suggest (010-AC15, 012-AC30). Ҷавобро PostNote ё ReelNote медиҳад.
function TasteItems({ post }: { post: Post }) {
  const t = useT();
  const { preference, suggest } = useNote(post);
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

// Профил танҳо ҳангоми кушодани меню пурсида мешавад.
function AuthorItems({
  post,
  onUnfollow,
  onMute,
  onFavorite,
}: {
  post: Post;
  onUnfollow: () => void;
  onMute: (muted: boolean) => void;
  onFavorite: (on: boolean) => void;
}) {
  const t = useT();
  const { data: profile } = useProfile(post.author.username);
  const { followStatus } = profile ?? post.author;
  const following = followStatus === "ACCEPTED";
  const muted = profile?.restriction?.mutedPosts ?? false;
  return (
    <>
      {following && (
        <MenuItem className="text-danger-ink" onSelect={onUnfollow}>
          {t.interactions.unfollow}
        </MenuItem>
      )}
      {following && profile && (
        <MenuItem onSelect={() => onFavorite(!profile.favorite)}>
          {profile.favorite
            ? t.explore.favorites.menuRemove
            : t.explore.favorites.menuAdd}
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
