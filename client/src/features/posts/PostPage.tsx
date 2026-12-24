"use client";

import { useEffect, useRef } from "react";
import { useMe } from "@/features/auth/session";
import { FollowButton } from "@/features/profile/FollowButton";
import { LoadError } from "@/features/profile/LoadError";
import { useProfile } from "@/features/profile/useProfile";
import { useT } from "@/shared/i18n/LocaleProvider";
import { Button } from "@/shared/ui/button";
import { SafeLink } from "@/shared/ui/SafeLink";
import { usePost, type Post } from "./api";
import { OwnPostMenu } from "./OwnPostMenu";
import { PostCard } from "./PostCard";
import { PostSkeleton } from "./PostSkeleton";

export function PostPage({ id }: { id: string }) {
  const me = useMe();
  const { data: post, error, isFetching, refetch } = usePost(id);
  // Пеш аз data: баъди қатъи обуна ё Block нусхаи дар хотира буда набояд монад.
  if (error?.status === 403 || error?.status === 404) return <Unavailable />;
  return (
    <div className="mx-auto w-full max-w-[470px] md:pt-6">
      {post ? (
        <PostCard
          post={post}
          header={
            post.authorId === me.id ? (
              <OwnPostMenu post={post} />
            ) : (
              <AuthorFollow post={post} onChange={refetch} />
            )
          }
        />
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
