"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { useMe } from "@/features/auth/session";
import type { Post } from "@/features/posts/api";
import { LoadError } from "@/features/profile/LoadError";
import { LoadMore } from "@/features/profile/LoadMore";
import { useT } from "@/shared/i18n/LocaleProvider";
import { Dialog, DialogContent } from "@/shared/ui/dialog";
import { useComments, type Comment } from "./api";
import { CommentForm } from "./CommentForm";
import { CommentItem } from "./CommentItem";
import { RowsSkeleton } from "./RowsSkeleton";

// Аз лента: дар телефон варақа аз поён, дар компютер равзана.
export function CommentsDialog({
  post,
  onClose,
}: {
  post: Post;
  onClose: () => void;
}) {
  const t = useT();
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        title={t.interactions.comments}
        className="md:w-[min(560px,calc(100vw-48px))]"
      >
        <Comments
          post={post}
          onNavigate={onClose}
          className="h-[70dvh] md:h-130"
        />
      </DialogContent>
    </Dialog>
  );
}

// onNavigate: гузариш ба профил равзанаро мебандад. intro: тавсиф болои шарҳҳо, children: байни рӯйхат ва майдон.
type Props = {
  post: Post;
  className?: string;
  onNavigate?: () => void;
  intro?: ReactNode;
  children?: ReactNode;
};
export function Comments({
  post,
  className,
  onNavigate,
  intro,
  children,
}: Props) {
  const t = useT();
  if (post.commentsOff)
    return (
      <div className={`flex flex-col ${className ?? ""}`}>
        <div className="min-h-0 flex-1 overflow-y-auto py-2">
          {intro}
          <p className="px-6 py-16 text-center text-muted">
            {t.interactions.commentsOff}
          </p>
        </div>
        {children}
      </div>
    );
  return (
    <OpenComments
      post={post}
      className={className}
      onNavigate={onNavigate}
      intro={intro}
    >
      {children}
    </OpenComments>
  );
}

function OpenComments({
  post,
  className = "",
  onNavigate,
  intro,
  children,
}: Props) {
  const t = useT();
  const me = useMe();
  const query = useComments(post.id);
  const [target, setTarget] = useState<Comment | null>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  // Менюи шарҳ фокусро ба худ бармегардонад, пас майдон баъди он фокус мегирад.
  useEffect(() => {
    if (target) field.current?.focus();
  }, [target]);
  const pages = query.data?.pages;
  const comments = pages && [
    ...(pages[0].pinned ?? []),
    ...pages.flatMap((page) => page.comments),
  ];
  return (
    <div className={`flex flex-col ${className}`}>
      <div className="min-h-0 flex-1 overflow-y-auto py-2">
        {intro}
        {comments ? (
          comments.length ? (
            <ul aria-label={t.interactions.comments}>
              {comments.map((comment) => (
                <CommentItem
                  key={comment.id}
                  comment={comment}
                  isPostAuthor={post.authorId === me.id}
                  onReply={setTarget}
                  onNavigate={onNavigate}
                />
              ))}
            </ul>
          ) : (
            <div className="px-6 py-16 text-center">
              <p className="text-2xl font-bold">{t.interactions.noComments}</p>
              <p className="text-sm text-muted">
                {t.interactions.noCommentsHint}
              </p>
            </div>
          )
        ) : query.error ? (
          <LoadError
            error={query.error}
            pending={query.isFetching}
            onRetry={() => query.refetch()}
          />
        ) : (
          <RowsSkeleton />
        )}
        <LoadMore query={query} />
      </div>
      {children}
      {post.canComment ? (
        <CommentForm
          postId={post.id}
          fieldRef={field}
          target={target}
          onTarget={setTarget}
        />
      ) : (
        <p className="border-t border-line p-4 text-center text-sm text-muted">
          {t.options.limited}
        </p>
      )}
    </div>
  );
}
