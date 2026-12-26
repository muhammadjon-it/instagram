"use client";

import { cn } from "cn";
import { Dialog as DialogPrimitive } from "radix-ui";
import { useRef, useState } from "react";
import { useMe } from "@/features/auth/session";
import type { Post } from "@/features/posts/api";
import { countCharacters } from "@/features/posts/captionText";
import { errorText } from "@/shared/i18n/errorText";
import { useT } from "@/shared/i18n/LocaleProvider";
import { Avatar } from "@/shared/ui/Avatar";
import { Button } from "@/shared/ui/button";
import { Dialog } from "@/shared/ui/dialog";
import { returnFocus } from "@/shared/ui/returnFocus";
import { useCancelRepost, useRepost } from "./api";
import { RepostIcon } from "./RepostIcon";

const MAX_NOTE = 60;
const EMOJI = ["😍", "😭", "😂", "❤️", "😔", "🥺", "💔", "🙏"];
const BADGE =
  "absolute flex items-center justify-center rounded-full bg-[#7a35f5] text-white";

// Бознашри худам дар кунҷи акс: аватар ва фикри ман. Пахш экрани навиштанро мекушояд.
export function RepostBubble({
  post,
  className,
}: {
  post: Post;
  className?: string;
}) {
  const t = useT();
  const { username, avatarMediaId } = useMe();
  const [open, setOpen] = useState(false);
  const { reposted, repostNote: note } = post.viewer;
  if (!reposted || post.state !== "PUBLISHED") return null;
  return (
    <>
      <button
        type="button"
        data-repost
        aria-label={
          note ? t.interactions.myRepost(note) : t.interactions.addThoughts
        }
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
        className={cn(
          "flex w-20 flex-col items-start pointer-coarse:outline-none",
          open && "opacity-0",
          className,
        )}
      >
        <span className="relative z-10 flex min-h-9 w-full items-center justify-center rounded-2xl bg-popover/90 px-2 py-1.5 shadow-md backdrop-blur-sm after:absolute after:-bottom-1 after:left-3.5 after:size-2.5 after:rounded-full after:bg-popover/90">
          <span
            className={cn(
              "line-clamp-3 text-center text-[11px]/[13px] break-words",
              note ? "text-ink" : "text-muted",
            )}
          >
            {note ?? t.interactions.addThoughts}
          </span>
        </span>
        <span className="relative -mt-0.5 ml-4">
          <Avatar
            name={username}
            mediaId={avatarMediaId}
            className="size-10 text-base"
          />
          <span className={`${BADGE} -right-1 -bottom-0.5 size-5`}>
            <RepostIcon className="size-3.5" strokeWidth={2.5} />
          </span>
        </span>
      </button>
      {open && <RepostEditor post={post} onClose={() => setOpen(false)} />}
    </>
  );
}

// Дар iPhone клавиатура болои саҳифа меистад: экран танҳо ҷойи намоёнро мегирад, то «Сабт» зери он намонад.
function fitToKeyboard(element: HTMLElement | null) {
  const view = window.visualViewport;
  if (!element || !view) return;
  const fit = () => {
    element.style.top = `${view.offsetTop}px`;
    element.style.height = `${view.height}px`;
  };
  fit();
  view.addEventListener("resize", fit);
  view.addEventListener("scroll", fit);
  return () => {
    view.removeEventListener("resize", fit);
    view.removeEventListener("scroll", fit);
  };
}

// Экрани фикр: замина дар ҳарду намуд хира аст, ҳубобча ранги намудро мегирад.
function RepostEditor({ post, onClose }: { post: Post; onClose: () => void }) {
  const t = useT();
  const { username, avatarMediaId } = useMe();
  const [note, setNote] = useState(post.viewer.repostNote ?? "");
  const input = useRef<HTMLTextAreaElement>(null);
  const save = useRepost(post.id);
  const cancel = useCancelRepost(post.id);
  const tooLong = countCharacters(note) > MAX_NOTE;
  const busy = save.isPending || cancel.isPending;
  const submit = () => {
    if (!busy && !tooLong) save.mutate(note, { onSuccess: onClose });
  };
  // Emoji ба ҷойи курсор меафтад.
  const insert = (emoji: string) => {
    const field = input.current!;
    field.focus();
    field.setRangeText(emoji, field.selectionStart, field.selectionEnd, "end");
    setNote(field.value);
  };
  const error = tooLong
    ? t.interactions.noteTooLong
    : save.error && errorText(t, save.error);
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-black/75" />
        <DialogPrimitive.Content
          ref={fitToKeyboard}
          aria-describedby={undefined}
          onCloseAutoFocus={returnFocus}
          onOpenAutoFocus={(event) => {
            event.preventDefault();
            input.current?.focus();
            input.current?.setSelectionRange(note.length, note.length);
          }}
          onClick={({ target }) => {
            if (!(target as Element).closest("[data-keep]")) onClose();
          }}
          className="fixed inset-x-0 top-0 z-50 flex h-dvh flex-col items-center overflow-y-auto text-white outline-none md:justify-center"
        >
          <DialogPrimitive.Title className="sr-only">
            {t.interactions.repost}
          </DialogPrimitive.Title>
          <div className="flex flex-1 flex-col items-center justify-center gap-8 p-4 md:flex-none">
            <div data-keep className="flex flex-col items-center">
              <div className="relative z-10 flex min-h-16 min-w-28 items-center rounded-[28px] bg-popover px-5 py-4 shadow-lg after:absolute after:-bottom-1.5 after:left-7 after:size-4 after:rounded-full after:bg-popover">
                <textarea
                  ref={input}
                  rows={3}
                  value={note}
                  aria-label={t.interactions.repostNote}
                  aria-invalid={Boolean(error)}
                  placeholder={t.interactions.addThoughts}
                  onChange={(event) => setNote(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key !== "Enter" || event.nativeEvent.isComposing)
                      return;
                    event.preventDefault();
                    submit();
                  }}
                  className="field-sizing-content w-40 resize-none bg-transparent text-center text-lg/6 text-ink outline-none placeholder:text-muted"
                />
              </div>
              <div className="relative -mt-1">
                <Avatar
                  name={username}
                  mediaId={avatarMediaId}
                  className="size-22 text-3xl text-ink"
                />
                <span className={`${BADGE} -right-0.5 bottom-0 size-7.5`}>
                  <RepostIcon className="size-5" strokeWidth={2.5} />
                </span>
              </div>
            </div>
            <p className="text-center text-sm">
              {t.interactions.youReposted}{" "}
              <button
                type="button"
                data-keep
                disabled={busy}
                className="min-h-11 font-bold hover:opacity-70"
                onClick={() => cancel.mutate(undefined, { onSuccess: onClose })}
              >
                {t.interactions.deleteRepost}
              </button>
            </p>
          </div>
          <div data-keep className="w-full max-w-lg px-3 pb-3 md:pb-0">
            {error && (
              <p
                role="alert"
                className="pb-2 text-center text-sm font-semibold"
              >
                {error}
              </p>
            )}
            <div className="flex justify-between pb-2">
              {EMOJI.map((emoji) => (
                <button
                  key={emoji}
                  type="button"
                  aria-label={t.interactions.addEmoji(emoji)}
                  className="flex size-11 items-center justify-center text-2xl hover:scale-110"
                  onClick={() => insert(emoji)}
                >
                  {emoji}
                </button>
              ))}
            </div>
            <Button
              variant="ghost"
              size="profile"
              className="w-full bg-white font-bold text-[#0c1014] hover:bg-white/85"
              pending={save.isPending}
              disabled={tooLong || cancel.isPending}
              onClick={submit}
            >
              {t.interactions.saveRepost}
            </Button>
          </div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </Dialog>
  );
}
