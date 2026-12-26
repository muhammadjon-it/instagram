"use client";

import { Sticker, X } from "lucide-react";
import { useEffect, useId, useState, type RefObject } from "react";
import { countCharacters, MAX_CAPTION } from "@/features/posts/captionText";
import { errorText } from "@/shared/i18n/errorText";
import { useT } from "@/shared/i18n/LocaleProvider";
import { Button } from "@/shared/ui/button";
import { EmojiButton } from "@/shared/ui/EmojiButton";
import { submitOnEnter } from "@/shared/ui/submitOnEnter";
import { StickerPicker } from "@/features/stories/Stickers";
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
  const [sticker, setSticker] = useState<string | null>(null);
  const [picking, setPicking] = useState(false);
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
      className="border-t border-line px-1 py-1.5"
      onSubmit={(event) => {
        event.preventDefault();
        const parentId = target ? (target.parentId ?? target.id) : undefined;
        send.mutate(
          { body: text, sticker: sticker ?? undefined, parentId },
          {
            onSuccess() {
              if (parentId) openReplies(parentId);
              setText("");
              setSticker(null);
              onTarget(null);
            },
          },
        );
      }}
    >
      {target && (
        <p className="flex items-center justify-between pl-3 text-sm text-muted">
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
      {picking && (
        <div className="px-3 py-2">
          <StickerPicker
            disabled={send.isPending}
            onChoose={(name) => {
              setSticker(name);
              setPicking(false);
              fieldRef.current?.focus();
            }}
          />
        </div>
      )}
      {sticker && (
        <p className="flex items-center gap-1 px-3 py-1">
          <img
            src={`/stickers/${sticker}.svg`}
            alt={t.options.sticker(sticker)}
            className="size-12"
          />
          <Button
            variant="ghost"
            size="icon"
            aria-label={t.extras.removeSticker}
            onClick={() => setSticker(null)}
          >
            <X aria-hidden="true" className="size-4" />
          </Button>
        </p>
      )}
      <div className="flex items-end">
        <EmojiButton field={fieldRef} onChange={setText} />
        <Button
          variant="ghost"
          size="icon"
          aria-label={t.options.chooseSticker}
          aria-expanded={picking}
          onClick={() => setPicking(!picking)}
        >
          <Sticker aria-hidden="true" className="size-5" />
        </Button>
        <textarea
          ref={fieldRef}
          rows={1}
          value={text}
          aria-label={t.interactions.write}
          placeholder={t.interactions.write}
          aria-invalid={tooLong}
          aria-describedby={tooLong || send.error ? `${id}-error` : undefined}
          className="field-sizing-content max-h-32 min-h-11 min-w-0 flex-1 resize-none bg-transparent px-2 py-2.5 text-base md:text-sm md:leading-6"
          enterKeyHint="send"
          onKeyDown={submitOnEnter}
          onChange={(event) => setText(event.target.value)}
        />
        <Button
          type="submit"
          variant="ghost"
          className="h-11 px-3 text-primary hover:bg-transparent hover:text-primary-hover"
          pending={send.isPending}
          disabled={(!text.trim() && !sticker) || tooLong}
        >
          {t.interactions.send}
        </Button>
      </div>
      {(tooLong || send.error) && (
        <p
          id={`${id}-error`}
          role="alert"
          className="px-3 pt-1 text-sm text-danger-ink"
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
