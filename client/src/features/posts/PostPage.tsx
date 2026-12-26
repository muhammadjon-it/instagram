"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useSyncExternalStore, type ReactNode } from "react";
import { useMe } from "@/features/auth/session";
import { Comments } from "@/features/interactions/Comments";
import { PostMenu } from "@/features/interactions/PostMenu";
import { PostNote, useTasteNote } from "@/features/interactions/PostNote";
import { FollowButton } from "@/features/profile/FollowButton";
import { LoadError } from "@/features/profile/LoadError";
import { useProfile } from "@/features/profile/useProfile";
import { ReelSkeleton } from "@/features/reels/ReelSlide";
import { useT } from "@/shared/i18n/LocaleProvider";
import { Button } from "@/shared/ui/button";
import { SafeLink } from "@/shared/ui/SafeLink";
import { postPath, usePost, type Post } from "./api";
import { OwnPostMenu } from "./OwnPostMenu";
import { PostCard } from "./PostCard";
import { PostSkeleton } from "./PostSkeleton";

const DESKTOP = "(min-width: 48rem)";
const useDesktop = () =>
  useSyncExternalStore(
    (onChange) => {
      const media = matchMedia(DESKTOP);
      media.addEventListener("change", onChange);
      return () => media.removeEventListener("change", onChange);
    },
    () => matchMedia(DESKTOP).matches,
    () => false,
  );

export function PostPage({ id }: { id: string }) {
  const me = useMe();
  const t = useT();
  const desktop = useDesktop();
  const router = useRouter();
  const section = useRef<HTMLElement>(null);
  const { data: post, error, isFetching, refetch } = usePost(id);
  // Пеш аз data: баъди қатъи обуна ё Block нусхаи дар хотира буда набояд монад.
  const isReel = !error && post?.kind === "REEL";
  // Огоҳинома, таърихи ҷустуҷӯ ва пайвандҳои кӯҳна навъи нашрро намедонанд.
  useEffect(() => {
    if (isReel) router.replace(postPath({ id, kind: "REEL" }));
  }, [isReel, id, router]);
  if (error?.status === 403 || error?.status === 404) return <Unavailable />;
  if (isReel) return <ReelSkeleton />;
  return (
    <div className="mx-auto w-full max-w-[470px] md:pt-6">
      {post ? (
        <Shown post={post}>
          <PostCard
            post={post}
            onComments={
              desktop
                ? () => section.current?.querySelector("textarea")?.focus()
                : undefined
            }
            header={
              post.authorId === me.id ? (
                <OwnPostMenu post={post} />
              ) : (
                <>
                  <AuthorFollow post={post} onChange={refetch} />
                  <PostMenu post={post} />
                </>
              )
            }
          />
          {desktop && post.state === "PUBLISHED" && (
            <section ref={section} aria-label={t.interactions.comments}>
              <Comments post={post} />
            </section>
          )}
        </Shown>
      ) : error ? (
        <LoadError
          error={error}
          pending={isFetching}
          onRetry={() => refetch()}
        />
      ) : (
        <PostSkeleton />
      )}
    </div>
  );
}

// Баъди Hide, Not Interested ё Don't suggest ба ҷойи пост паём меистад (012-AC30).
function Shown({ post, children }: { post: Post; children: ReactNode }) {
  const { covers } = useTasteNote(post);
  return (
    <>
      <PostNote post={post} />
      {!covers && children}
    </>
  );
}

// Ҳолат аз профили муаллиф меояд, пас тугма ва профил ҳеҷ гоҳ фарқ намекунанд.
function AuthorFollow({
  post,
  onChange,
}: {
  post: Post;
  onChange: () => unknown;
}) {
  const { data: profile } = useProfile(post.author.username);
  const status = profile?.followStatus;
  const previous = useRef(status);
  useEffect(() => {
    if (previous.current !== undefined && previous.current !== status)
      onChange();
    previous.current = status;
  }, [status, onChange]);
  if (!profile) return null;
  return (
    <FollowButton
      person={{
        ...post.author,
        isMe: false,
        followStatus: profile.followStatus,
      }}
    />
  );
}

function Unavailable() {
  const t = useT();
  return (
    <div className="flex min-h-[70dvh] flex-col items-center justify-center gap-3 p-6 text-center">
      <h1 className="text-xl font-semibold">{t.posts.unavailable}</h1>
      <p className="text-muted">{t.posts.unavailableHint}</p>
      <Button asChild variant="secondary" size="profile" className="mt-4">
        <SafeLink href="/">{t.posts.home}</SafeLink>
      </Button>
    </div>
  );
}
