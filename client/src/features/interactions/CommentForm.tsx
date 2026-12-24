"use client";

import { X } from "lucide-react";
import { useEffect, useId, useState, type RefObject } from "react";
import { countCharacters, MAX_CAPTION } from "@/features/posts/captionText";
import { errorText } from "@/shared/i18n/errorText";
import { useT } from "@/shared/i18n/LocaleProvider";
import { Button } from "@/shared/ui/button";
import { useSendComment, type Comment } from "./api";
import { openReplies } from "./repliesStore";

// target: ба кӣ ҷавоб дода мешавад. @номаш дар аввали матн меистад.
export function CommentForm({
  postId,
  fieldRef,
  target,
  onTarget,
}: {
  postId: string;
  fieldRef: RefObject<HTMLTextAreaElement | null>;
  target: Comment | null;
  onTarget: (target: Comment | null) => void;
}) {
  const t = useT();
  const id = useId();
  const [text, setText] = useState("");
  const send = useSendComment(postId);
  useEffect(() => {
    if (!target) return;
    const mention = `@${target.author.username} `;
    setText((old) => mention + old.replace(/^@[a-z0-9._]+ /, ""));
  }, [target]);
  const count = countCharacters(text);
  const tooLong = count > MAX_CAPTION;
  return (
    <form
      className="border-t border-line p-3"
      onSubmit={(event) => {
        event.preventDefault();
        const parentId = target ? (target.parentId ?? target.id) : undefined;
        send.mutate(
          { body: text, parentId },
          {
            onSuccess() {
              if (parentId) openReplies(parentId);
              setText("");
              onTarget(null);
            },
          },
        );
      }}
    >
      {target && (
        <p className="flex items-center justify-between pl-1 text-sm text-muted">
          <span className="truncate">
            {t.interactions.replyingTo(target.author.username)}
          </span>
          <Button
            variant="ghost"
            size="icon"
            aria-label={t.interactions.cancelReply}
            onClick={() => {
              onTarget(null);
              setText((old) => old.replace(/^@[a-z0-9._]+ /, ""));
              fieldRef.current?.focus();
            }}
          >
            <X aria-hidden="true" className="size-4" />
          </Button>
        </p>
      )}
      <div className="flex items-end gap-2">
        <textarea
          ref={fieldRef}
          rows={1}
          value={text}
          aria-label={t.interactions.write}
          placeholder={t.interactions.write}
          aria-invalid={tooLong}
          aria-describedby={tooLong || send.error ? `${id}-error` : undefined}
          className="field-sizing-content max-h-32 min-h-11 min-w-0 flex-1 resize-none rounded-xl border border-line bg-bg px-3 py-2 text-base"
          onChange={(event) => setText(event.target.value)}
        />
        <Button
          type="submit"
          size="profile"
          pending={send.isPending}
          disabled={!text.trim() || tooLong}
        >
          {t.interactions.send}
        </Button>
      </div>
      {(tooLong || send.error) && (
        <p
          id={`${id}-error`}
          role="alert"
          className="pt-1 text-sm text-danger-ink"
        >
          {tooLong
            ? t.interactions.tooLong(count)
            : send.error?.fieldErrors?.body
              ? t.interactions.emptyText
              : errorText(t, send.error!)}
        </p>
      )}
    </form>
  );
}
