"use client";

import { useQueryClient } from "@tanstack/react-query";
import { cn } from "cn";
import {
  EllipsisVertical,
  Phone,
  Play,
  Reply as ReplyIcon,
  Smile,
  Video,
} from "lucide-react";
import { Popover } from "radix-ui";
import { useState, type ReactNode } from "react";
import { useMe } from "@/features/auth/session";
import { ReportDialog } from "@/features/interactions/ReportDialog";
import { ConfirmDialog } from "@/features/profile/ConfirmDialog";
import { api } from "@/shared/api/client";
import { errorText } from "@/shared/i18n/errorText";
import { useT } from "@/shared/i18n/LocaleProvider";
import { EMOJI } from "@/shared/ui/EmojiButton";
import { Menu, MenuContent, MenuItem, MenuTrigger } from "@/shared/ui/menu";
import { showToast } from "@/shared/ui/toast";
import {
  canReact,
  useMessageAction,
  type AnyMessage,
  type Chat,
  type Message,
  type Reply,
} from "./api";
import { Thumb } from "@/features/posts/Thumb";
import { PlanCard } from "./PlanCard";
import { PollCard } from "./PollCard";
import { MessageCard } from "./Cards";
import { MediaViewer } from "./MediaViewer";
import { dropSent, retry, type Pending } from "./outbox";
import { PersonAvatar, useEventText, usePersonName } from "./people";
import { SeenDialog } from "./SeenDialog";
import { useTranslation } from "./translate";
import { VoicePlayer } from "./VoicePlayer";

const QUICK = ["❤️", "😂", "😮", "😢", "😡", "👍"];
const EDIT_MS = 15 * 60_000;
const ICON =
  "flex size-8 items-center justify-center rounded-full text-muted hover:bg-surface hover:text-ink pointer-coarse:size-11 [&_svg]:size-4.5";

// Кунҷҳои паёмҳои пайиҳами як кас: тарафи худаш хурд, мисли Instagram.
const corners = (own: boolean, isFirst: boolean, isLast: boolean) =>
  cn(
    "rounded-[18px]",
    own
      ? [!isFirst && "rounded-tr-sm", !isLast && "rounded-br-sm"]
      : [!isFirst && "rounded-tl-sm", !isLast && "rounded-bl-sm"],
  );
const bubble = (own: boolean) =>
  cn(
    "w-fit max-w-full px-3 py-[7px] text-[15px] leading-5 break-words whitespace-pre-wrap",
    own ? "bg-primary text-white" : "bg-secondary",
  );
// Танҳо emoji (то 3): калон ва бе қуттӣ.
const onlyEmoji = (text: string) => {
  const parts = [...new Intl.Segmenter().segment(text.trim())];
  return (
    parts.length <= 3 &&
    parts.every(({ segment }) => /^\p{Extended_Pictographic}/u.test(segment))
  );
};

function BodyText({
  body,
  own,
  className,
}: {
  body: string;
  own: boolean;
  className: string;
}) {
  return onlyEmoji(body) ? (
    <p className="py-1 text-5xl leading-tight">{body}</p>
  ) : (
    <p className={cn(bubble(own), className)}>{body}</p>
  );
}

function ReplyPreview({
  reply,
  own,
  onJump,
}: {
  reply: Reply;
  own: boolean;
  onJump?: (seq: number) => void;
}) {
  const t = useT();
  const me = useMe();
  const nameOf = usePersonName();
  if (!reply.available)
    return (
      <p className="mb-1 rounded-[18px] border border-line px-3 py-2 text-sm text-muted">
        {t.direct.gone}
      </p>
    );
  return (
    <button
      type="button"
      onClick={() => onJump?.(reply.seq)}
      className={cn(
        "mb-1 flex max-w-full flex-col gap-1 text-left text-sm",
        own ? "items-end" : "items-start",
      )}
    >
      <span className="px-1 text-xs text-muted">
        {reply.senderId === me.id
          ? own
            ? t.direct.replyYou
            : t.direct.replyTo(t.direct.you)
          : t.direct.replyTo(nameOf(reply.sender))}
      </span>
      {reply.media ? (
        <Thumb media={reply.media} className="size-16 rounded-xl opacity-75" />
      ) : (
        <span className="line-clamp-2 max-w-full rounded-[18px] bg-secondary px-3 py-1.5 break-words text-ink/75">
          {reply.content === "TEXT"
            ? reply.body
            : t.direct.content[reply.content]}
        </span>
      )}
    </button>
  );
}

// Сатри хурди мобайн: гурӯҳ ё занг. Амал ва ҷавоб надорад.
export function EventRow({ message }: { message: Message }) {
  const text = useEventText();
  const { event, sender } = message;
  if (!event) return null;
  const Icon = event.kind !== "call" ? null : event.video ? Video : Phone;
  return (
    <p
      data-event={event.kind}
      className="my-3 flex items-center justify-center gap-1.5 px-6 text-center text-xs text-muted"
    >
      {Icon && <Icon className="size-3.5 shrink-0" aria-hidden="true" />}
      <span className="min-w-0 break-words">{text(event, sender)}</span>
    </p>
  );
}

export function MessageRow({
  chat,
  message,
  isFirst,
  isLast,
  lit,
  state,
  onJump,
  onReply,
  onEdit,
}: {
  chat: Chat;
  message: Message;
  isFirst: boolean;
  isLast: boolean;
  lit: boolean;
  state: string | null;
  onJump: (seq: number) => void;
  onReply: (message: Message) => void;
  onEdit: (message: Message) => void;
}) {
  const t = useT();
  const me = useMe();
  // Дар чати дунафара акс аз сарлавҳа меояд: касе, ки маро бастааст, онро пинҳон кардааст.
  const author = chat.other ?? message.sender;
  const authorName = usePersonName()(author);
  const own = message.senderId === me.id;
  const translation = useTranslation(message);
  // Дар экрани ламсӣ hover нест: пахши паём амалҳоро нишон медиҳад.
  const [touched, setTouched] = useState(false);
  const [viewing, setViewing] = useState(false);
  const { media, card, body, reactions } = message;
  const shape = corners(own, isFirst, isLast);
  return (
    <div
      className={cn(
        "group/row relative flex items-end gap-2",
        own && "justify-end",
        isFirst ? "mt-2" : "mt-0.5",
        reactions.length > 0 && "mb-5",
      )}
      onPointerUp={(event) =>
        event.pointerType === "touch" && setTouched(!touched)
      }
    >
      {!own && (
        <span className="w-7 shrink-0">
          {isLast && (
            <PersonAvatar person={author} className="size-7 text-xs" />
          )}
        </span>
      )}
      <div
        className={cn(
          "flex max-w-[min(75%,564px)] min-w-0 flex-col",
          own ? "items-end" : "items-start",
        )}
      >
        {chat.group && !own && isFirst && (
          <p className="max-w-full truncate px-3 pb-0.5 text-xs text-muted">
            {authorName}
          </p>
        )}
        {message.replyTo && (
          <ReplyPreview reply={message.replyTo} own={own} onJump={onJump} />
        )}
        <div
          className={cn(
            "flex max-w-full items-center gap-1",
            own && "flex-row-reverse",
          )}
        >
          <div
            data-message={message.id}
            className={cn(
              "relative flex min-w-0 flex-col gap-0.5 rounded-[18px] transition-shadow duration-300",
              own ? "items-end" : "items-start",
              lit && "ring-3 ring-primary/60",
            )}
          >
            <span className="sr-only">{own ? t.direct.you : authorName}: </span>
            {card && <MessageCard card={card} message={message} />}
            {message.poll && (
              <PollCard chat={chat} message={message} poll={message.poll} />
            )}
            {message.plan && (
              <PlanCard chat={chat} message={message} plan={message.plan} />
            )}
            {media &&
              (message.content === "VOICE" ? (
                <VoicePlayer
                  src={media.url}
                  durationMs={media.durationMs}
                  own={own}
                  className={shape}
                />
              ) : (
                <button
                  type="button"
                  aria-label={`${t.direct.openFile}: ${t.direct.content[message.content]}`}
                  onClick={() => setViewing(true)}
                  className={cn("relative block overflow-hidden", shape)}
                >
                  <FileBox
                    width={media.width}
                    height={media.height}
                    isVideo={message.content === "VIDEO"}
                  >
                    <Thumb media={media} className="size-full" />
                  </FileBox>
                </button>
              ))}
            {body !== null && (
              <BodyText body={body} own={own} className={shape} />
            )}
            {reactions.length > 0 && (
              <span
                role="img"
                aria-label={t.direct.reactions(
                  reactions.map((row) => row.emoji).join(" "),
                )}
                className={cn(
                  "absolute -bottom-5 z-10 flex h-6 w-max items-center whitespace-nowrap gap-0.5 rounded-full border-2 border-bg bg-secondary px-1.5 text-sm",
                  own ? "right-2" : "left-2",
                )}
              >
                {[...new Set(reactions.map((row) => row.emoji))].join("")}
                {reactions.length > 1 && (
                  <span className="text-xs text-muted">{reactions.length}</span>
                )}
              </span>
            )}
          </div>
          <Actions
            chat={chat}
            message={message}
            own={own}
            shown={touched}
            onTranslate={translation.start}
            onReply={onReply}
            onEdit={onEdit}
          />
        </div>
        {translation.view}
        {(message.editedAt || state) && (
          <p
            className={cn(
              "px-1 pt-1 text-xs text-muted",
              reactions.length > 0 && "mt-5 -mb-5",
            )}
          >
            {message.editedAt && t.direct.edited}
            {message.editedAt && state && " · "}
            {state && <span data-status>{state}</span>}
          </p>
        )}
      </div>
      {viewing && media && (
        <MediaViewer media={media} onClose={() => setViewing(false)} />
      )}
    </div>
  );
}

// Ҷойи акс пеш аз боргирӣ нигоҳ дошта мешавад, то чат наҷаҳад.
function FileBox({
  width,
  height,
  isVideo,
  children,
}: {
  width: number | null;
  height: number | null;
  isVideo: boolean;
  children: ReactNode;
}) {
  const ratio = width && height ? width / height : 3 / 4;
  return (
    <span
      className="relative block w-59 max-w-full bg-secondary"
      style={{ aspectRatio: Math.min(1.91, Math.max(9 / 16, ratio)) }}
    >
      {children}
      {isVideo && (
        <span className="absolute inset-0 flex items-center justify-center">
          <span className="flex size-12 items-center justify-center rounded-full bg-black/55">
            <Play className="ml-0.5 size-6 fill-white text-white" />
          </span>
        </span>
      )}
    </span>
  );
}

function Actions({
  chat,
  message,
  own,
  shown,
  onTranslate,
  onReply,
  onEdit,
}: {
  chat: Chat;
  message: Message;
  own: boolean;
  shown: boolean;
  onTranslate: (() => void) | null;
  onReply: (message: Message) => void;
  onEdit: (message: Message) => void;
}) {
  const t = useT();
  const me = useMe();
  const [open, setOpen] = useState(false);
  const [all, setAll] = useState(false);
  const [dialog, setDialog] = useState<"unsend" | "report" | "seen" | null>(
    null,
  );
  const [now, setNow] = useState(0);
  const path = `/messages/${message.id}`;
  const react = useMessageAction((emoji: string | null) =>
    api<AnyMessage>(
      `${path}/reaction`,
      emoji ? { method: "PUT", body: { emoji } } : { method: "DELETE" },
    ),
  );
  const unsend = useMessageAction(() =>
    api<AnyMessage>(path, { method: "DELETE" }),
  );
  const pin = useMessageAction((on: boolean) =>
    api<AnyMessage>(`${path}/pin`, { method: on ? "PUT" : "DELETE" }),
  );
  const mine = message.reactions.find((row) => row.accountId === me.id)?.emoji;
  const pick = (emoji: string) => {
    setOpen(false);
    // Такрори ҳамон emoji онро мебардорад (009-AC15).
    react.mutate(emoji === mine ? null : emoji);
  };
  async function copy() {
    try {
      await navigator.clipboard.writeText(message.body!);
      showToast(t.direct.copied);
    } catch {
      showToast(t.direct.copyFailed, "error");
    }
  }
  const canEdit =
    own &&
    chat.canSend &&
    message.body !== null &&
    now - new Date(message.createdAt).getTime() < EDIT_MS;
  const hasMenu = own || message.body !== null || !chat.pending;
  return (
    <div
      onPointerUp={(event) => event.stopPropagation()}
      className={cn(
        "flex shrink-0 opacity-0 group-focus-within/row:opacity-100 group-hover/row:opacity-100 has-data-[state=open]:opacity-100",
        own && "flex-row-reverse",
        shown
          ? "pointer-coarse:opacity-100"
          : "pointer-coarse:pointer-events-none pointer-coarse:not-focus-within:hidden",
      )}
    >
      {canReact(chat) && (
        <>
          <Popover.Root
            open={open}
            onOpenChange={(value) => {
              setOpen(value);
              setAll(false);
            }}
          >
            <Popover.Trigger asChild>
              <button
                type="button"
                aria-label={t.direct.react}
                className={ICON}
              >
                <Smile aria-hidden="true" />
              </button>
            </Popover.Trigger>
            <Popover.Portal>
              <Popover.Content
                side="top"
                collisionPadding={8}
                aria-label={t.direct.react}
                className={cn(
                  "z-50 border border-line bg-popover p-1.5 shadow-lg",
                  all
                    ? "grid max-h-72 grid-cols-7 overflow-y-auto rounded-2xl"
                    : "flex rounded-full",
                )}
              >
                {(all ? EMOJI : QUICK).map((emoji) => (
                  <button
                    key={emoji}
                    type="button"
                    aria-pressed={emoji === mine}
                    onClick={() => pick(emoji)}
                    className="size-10 rounded-full text-2xl hover:bg-surface aria-pressed:bg-secondary max-md:size-11"
                  >
                    {emoji}
                  </button>
                ))}
                {!all && (
                  <button
                    type="button"
                    aria-label={t.direct.allEmoji}
                    onClick={() => setAll(true)}
                    className="size-10 rounded-full text-xl text-muted hover:bg-surface max-md:size-11"
                  >
                    +
                  </button>
                )}
              </Popover.Content>
            </Popover.Portal>
          </Popover.Root>
          {chat.canSend && (
            <button
              type="button"
              aria-label={t.direct.reply}
              onClick={() => onReply(message)}
              className={ICON}
            >
              <ReplyIcon aria-hidden="true" />
            </button>
          )}
        </>
      )}
      {hasMenu && (
        <Menu
          modal={false}
          onOpenChange={(value) => value && setNow(Date.now())}
        >
          <MenuTrigger asChild>
            <button type="button" aria-label={t.direct.more} className={ICON}>
              <EllipsisVertical aria-hidden="true" />
            </button>
          </MenuTrigger>
          <MenuContent align={own ? "end" : "start"} className="w-52">
            {canEdit && (
              <MenuItem onSelect={() => onEdit(message)}>
                {t.direct.edit}
              </MenuItem>
            )}
            {message.body !== null && (
              <MenuItem onSelect={copy}>{t.direct.copy}</MenuItem>
            )}
            {onTranslate && (
              <MenuItem onSelect={onTranslate}>
                {t.chatExtras.translate}
              </MenuItem>
            )}
            {chat.canSend && !message.vanish && (
              <MenuItem onSelect={() => pin.mutate(!message.pinned)}>
                {message.pinned ? t.chatCards.unpin : t.chatCards.pin}
              </MenuItem>
            )}
            {own && chat.group && !chat.group.left && !chat.group.isChannel && (
              <MenuItem onSelect={() => setDialog("seen")}>
                {t.groups.whoSaw}
              </MenuItem>
            )}
            {own ? (
              <MenuItem
                className="text-danger-ink"
                onSelect={() => setDialog("unsend")}
              >
                {t.direct.unsend}
              </MenuItem>
            ) : (
              <MenuItem
                className="text-danger-ink"
                onSelect={() => setDialog("report")}
              >
                {t.direct.report}
              </MenuItem>
            )}
          </MenuContent>
        </Menu>
      )}
      {dialog === "report" && (
        <ReportDialog
          kind="MESSAGE"
          targetId={message.id}
          onClose={() => setDialog(null)}
        />
      )}
      {dialog === "seen" && chat.group && (
        <SeenDialog
          group={chat.group}
          message={message}
          onClose={() => setDialog(null)}
        />
      )}
      {dialog === "unsend" && (
        <ConfirmDialog
          title={t.direct.unsendTitle}
          text={t.direct.unsendHint}
          action={t.direct.unsend}
          danger
          pending={unsend.isPending}
          onClose={() => setDialog(null)}
          onConfirm={() => unsend.mutate(undefined)}
        />
      )}
    </div>
  );
}

// Паёми ҳанӯз нарафта: ҳолат, пешрафти файл ва «Такрор» (009-AC11, AC12, AC19).
export function PendingRow({ item }: { item: Pending }) {
  const t = useT();
  const client = useQueryClient();
  const { file, voice, body, state, progress, error, replyTo } = item;
  const failed = state === "failed";
  const busy = file || voice;
  return (
    <div className="mt-2 flex flex-col items-end">
      <div
        className={cn(
          "flex max-w-[min(75%,564px)] flex-col items-end gap-0.5",
          failed || "opacity-70",
        )}
      >
        {replyTo && <ReplyPreview reply={replyTo} own />}
        {file && (
          <span className="block overflow-hidden rounded-[18px]">
            <FileBox
              width={file.size?.width ?? null}
              height={file.size?.height ?? null}
              isVideo={file.isVideo}
            >
              {file.isVideo ? (
                <video
                  src={`${file.url}#t=0.1`}
                  muted
                  playsInline
                  className="size-full object-cover"
                />
              ) : (
                <img
                  src={file.url}
                  alt={t.direct.content.IMAGE}
                  className="size-full object-cover"
                />
              )}
            </FileBox>
          </span>
        )}
        {voice && (
          <VoicePlayer
            src={voice.url}
            durationMs={voice.durationMs}
            own
            className="rounded-[18px]"
          />
        )}
        {body !== null && (
          <BodyText body={body} own className="rounded-[18px]" />
        )}
      </div>
      {failed ? (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-end text-xs"
        >
          <span className="text-danger-ink">
            {t.direct.states.failed}
            {error && error.status > 0 && ` · ${errorText(t, error)}`}
          </span>
          <button
            type="button"
            className="min-h-11 px-3 font-semibold text-link"
            onClick={() => retry(client, item.key)}
          >
            {t.direct.retry}
          </button>
          <button
            type="button"
            className="min-h-11 px-1 font-semibold text-muted"
            onClick={() => dropSent(item.key)}
          >
            {t.direct.remove}
          </button>
        </div>
      ) : (
        <p className="px-1 pt-1 text-xs text-muted">
          <span data-status>
            {progress !== null
              ? t.direct.uploading(Math.round(progress * 100))
              : busy
                ? t.direct.processing
                : t.direct.states.sending}
          </span>
          {busy && (
            <button
              type="button"
              className="ml-2 min-h-8 font-semibold"
              onClick={() => dropSent(item.key)}
            >
              {t.direct.voice.cancel}
            </button>
          )}
        </p>
      )}
    </div>
  );
}
