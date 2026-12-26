"use client";

import {
  CircleHelp,
  Ellipsis,
  Heart,
  MessageCircle,
  Pin,
  SendHorizontal,
} from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { useMe } from "@/features/auth/session";
import { useFail } from "@/features/interactions/api";
import { ConfirmDialog } from "@/features/profile/ConfirmDialog";
import { api, type ApiError } from "@/shared/api/client";
import { useT } from "@/shared/i18n/LocaleProvider";
import { Avatar } from "@/shared/ui/Avatar";
import { Menu, MenuContent, MenuItem, MenuTrigger } from "@/shared/ui/menu";
import { showToast } from "@/shared/ui/toast";
import { useLiveAction, type Live, type LiveComment, type Person } from "./api";
import { addComment, sendHeart, useLiveRoom } from "./session";

const MAX = 200;
export const ROUND =
  "flex size-11 shrink-0 items-center justify-center rounded-full bg-white/15 text-white hover:bg-white/25 disabled:opacity-50";

export function LiveChat({ live, extra }: { live: Live; extra?: ReactNode }) {
  const t = useT();
  const comments = useLiveRoom((state) => state.comments);
  const [kicked, setKicked] = useState<Person | null>(null);
  const action = useLiveAction(live.id);
  const list = useRef<HTMLUListElement>(null);
  const last = comments.at(-1)?.id;
  const bottom = useRef(true);
  // Шарҳи нав намоён аст, агар корбар болотарро нахонда бошад.
  useEffect(() => {
    if (bottom.current && list.current)
      list.current.scrollTop = list.current.scrollHeight;
  }, [last]);
  return (
    <section
      aria-label={t.live.comments}
      className="flex min-h-0 flex-col gap-2 text-sm md:h-full md:justify-end"
    >
      {live.question && (
        <div className="rounded-2xl bg-white p-3 text-black">
          <p className="text-xs font-semibold text-black/65">
            {t.live.question} · {live.question.author.username}
          </p>
          <p className="font-semibold break-words">{live.question.body}</p>
        </div>
      )}
      <ul
        ref={list}
        aria-live="polite"
        tabIndex={0}
        onScroll={({ currentTarget: box }) => {
          bottom.current =
            box.scrollHeight - box.scrollTop - box.clientHeight < 40;
        }}
        className="flex max-h-44 min-h-0 flex-col gap-2 overflow-y-auto md:max-h-none md:flex-1"
      >
        {comments.map((comment) => (
          <Row
            key={comment.id}
            comment={comment}
            live={live}
            onKick={() => setKicked(comment.author)}
          />
        ))}
      </ul>
      {live.pinned && (
        <div className="flex items-start gap-2 rounded-xl bg-white/15 p-2">
          <Pin className="mt-0.5 size-4 shrink-0" aria-label={t.live.pinned} />
          <p className="min-w-0 flex-1 break-words">
            <span className="font-semibold">{live.pinned.author.username}</span>{" "}
            {live.pinned.body}
          </p>
          {live.isHost && (
            <button
              type="button"
              className="shrink-0 font-semibold underline"
              onClick={() => action.mutate({ body: { pinnedCommentId: null } })}
            >
              {t.live.unpin}
            </button>
          )}
        </div>
      )}
      <Composer live={live} extra={extra} />
      {kicked && (
        <ConfirmDialog
          title={t.live.kickTitle(kicked.username)}
          text={t.live.kickHint}
          action={t.live.kick}
          danger
          pending={action.isPending}
          onConfirm={() =>
            action.mutate(
              { path: `/viewers/${kicked.id}`, method: "DELETE" },
              { onSuccess: () => setKicked(null) },
            )
          }
          onClose={() => setKicked(null)}
        />
      )}
    </section>
  );
}

function Row({
  comment,
  live,
  onKick,
}: {
  comment: LiveComment;
  live: Live;
  onKick: () => void;
}) {
  const t = useT();
  const me = useMe();
  const action = useLiveAction(live.id);
  const { author, body } = comment;
  const own = author.id === me.id;
  return (
    <li className="flex items-start gap-2 md:first:mt-auto">
      <Avatar
        name={author.username}
        mediaId={author.avatarMediaId}
        className="size-8 text-sm"
      />
      <p className="min-w-0 flex-1 break-words">
        <span className="block font-semibold">{author.username}</span>
        {body}
      </p>
      {(live.isHost || own) && (
        <Menu modal={false}>
          <MenuTrigger
            aria-label={t.live.actions(author.username)}
            className="flex size-8 shrink-0 items-center justify-center rounded-full hover:bg-white/15"
          >
            <Ellipsis className="size-4" aria-hidden="true" />
          </MenuTrigger>
          <MenuContent align="end">
            {live.isHost && (
              <MenuItem
                onSelect={() =>
                  action.mutate({ body: { pinnedCommentId: comment.id } })
                }
              >
                {t.live.pin}
              </MenuItem>
            )}
            <MenuItem
              onSelect={() =>
                action.mutate({
                  path: `/comments/${comment.id}`,
                  method: "DELETE",
                })
              }
            >
              {t.live.remove}
            </MenuItem>
            {live.isHost && !own && (
              <MenuItem className="text-danger-ink" onSelect={onKick}>
                {t.live.kick}
              </MenuItem>
            )}
          </MenuContent>
        </Menu>
      )}
    </li>
  );
}

function Composer({ live, extra }: { live: Live; extra?: ReactNode }) {
  const t = useT();
  const fail = useFail();
  const [text, setText] = useState("");
  const [asking, setAsking] = useState(false);
  const [pending, setPending] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const closed = live.commentsOff && !asking;
  const placeholder = asking
    ? t.live.ask
    : closed
      ? t.live.commentsOff
      : t.live.comment;
  // Дар хато матн мемонад (015-AC12).
  const send = async () => {
    if (!text.trim() || pending) return;
    setPending(true);
    try {
      const { comment } = await api<{ comment: LiveComment }>(
        `/live/${live.id}/comments`,
        {
          method: "POST",
          body: { body: text, kind: asking ? "QUESTION" : "COMMENT" },
        },
      );
      setText("");
      if (asking) {
        showToast(t.live.asked);
        setAsking(false);
      } else addComment(comment);
    } catch (error) {
      fail(error as ApiError);
    } finally {
      setPending(false);
      input.current?.focus();
    }
  };
  return (
    <form
      className="flex shrink-0 items-center gap-2"
      onSubmit={(event) => {
        event.preventDefault();
        void send();
      }}
    >
      {!live.isHost && (
        <button
          type="button"
          aria-label={asking ? t.live.commentMode : t.live.askMode}
          aria-pressed={asking}
          className={ROUND}
          onClick={() => {
            setAsking(!asking);
            input.current?.focus();
          }}
        >
          {asking ? (
            <MessageCircle className="size-5" aria-hidden="true" />
          ) : (
            <CircleHelp className="size-5" aria-hidden="true" />
          )}
        </button>
      )}
      <input
        ref={input}
        value={text}
        maxLength={MAX}
        disabled={closed}
        aria-label={placeholder}
        placeholder={placeholder}
        onChange={(event) => setText(event.target.value)}
        className="h-11 min-w-0 flex-1 rounded-full border border-white/40 bg-black/30 px-4 text-white placeholder:text-white/75 disabled:opacity-60"
      />
      {text.trim() ? (
        <button
          type="submit"
          aria-label={t.live.send}
          aria-busy={pending}
          disabled={pending}
          className={ROUND}
        >
          <SendHorizontal className="size-5" aria-hidden="true" />
        </button>
      ) : (
        <>
          {extra}
          {!live.isHost && (
            <button
              type="button"
              aria-label={t.live.heart}
              className={ROUND}
              onClick={sendHeart}
            >
              <Heart
                className="size-5 fill-[#ff3040] text-[#ff3040]"
                aria-hidden="true"
              />
            </button>
          )}
        </>
      )}
    </form>
  );
}
