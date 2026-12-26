"use client";

import { useQueryClient } from "@tanstack/react-query";
import { cn } from "cn";
import { Clock, Image as ImageIcon, Mic, X } from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { ACCEPT, readFile, type FileInfo } from "@/features/posts/create/files";
import { api } from "@/shared/api/client";
import { useT } from "@/shared/i18n/LocaleProvider";
import { Button } from "@/shared/ui/button";
import { EmojiButton } from "@/shared/ui/EmojiButton";
import { submitOnEnter } from "@/shared/ui/submitOnEnter";
import { showToast } from "@/shared/ui/toast";
import {
  useMessageAction,
  type AnyMessage,
  type Chat,
  type Message,
} from "./api";
import { sendTyping, stopTyping } from "./live";
import { sendMessage } from "./outbox";
import { useMe } from "@/features/auth/session";
import { usePersonName } from "./people";
import { Recorder } from "./Recorder";
import { AddCard } from "./AddCard";
import { ReplyPicker } from "./ReplyPicker";
import { ScheduleDialog } from "./Scheduled";

const MAX = 1000;
const draftKey = (me: string, id: string) => `ig_draft:${me}:${id}`;
const readDraft = (key: string) => {
  try {
    return sessionStorage.getItem(key) ?? "";
  } catch {
    return "";
  }
};
const saveDraft = (key: string, text: string) => {
  try {
    if (text) sessionStorage.setItem(key, text);
    else sessionStorage.removeItem(key);
  } catch {
    // Анбор баста аст: матн танҳо дар экран мемонад.
  }
};

export function Composer({
  chat,
  replyTo,
  editing,
  onDone,
}: {
  chat: Chat;
  replyTo: Message | null;
  editing: Message | null;
  onDone: () => void;
}) {
  const t = useT();
  const me = useMe();
  const client = useQueryClient();
  const nameOf = usePersonName();
  const key = draftKey(me.id, chat.id);
  const [draft, setDraft] = useState(() => readDraft(key));
  const [edited, setEdited] = useState("");
  const [file, setFile] = useState<FileInfo | null>(null);
  const [recording, setRecording] = useState(false);
  const [scheduling, setScheduling] = useState(false);
  const field = useRef<HTMLTextAreaElement>(null);
  const picker = useRef<HTMLInputElement>(null);
  const text = editing ? edited : draft;
  const setText = (value: string) => {
    if (editing) return setEdited(value);
    setDraft(value);
    saveDraft(key, value);
    if (value.trim()) sendTyping(chat.id);
  };
  const edit = useMessageAction((body: string) =>
    api<AnyMessage>(`/messages/${editing!.id}`, {
      method: "PATCH",
      body: { body },
    }),
  );

  const editId = editing?.id;
  const replyId = replyTo?.id;
  useEffect(() => {
    if (editing) setEdited(editing.body ?? "");
    // Матни аввал танҳо ҳангоми сар кардани таҳрир гирифта мешавад.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editId]);
  useEffect(() => {
    // Менюи паём ҳангоми пӯшидан фокусро ба худ мегирад, пас каме баъдтар.
    if (!editId && !replyId) return;
    const timer = setTimeout(() => field.current?.focus(), 50);
    return () => clearTimeout(timer);
  }, [editId, replyId]);
  // Дар компютер майдон фавран тайёр аст, дар телефон клавиатура худаш намебарояд.
  useEffect(() => {
    if (matchMedia("(pointer: fine)").matches) field.current?.focus();
  }, []);
  useLayoutEffect(() => {
    const element = field.current;
    if (!element) return;
    element.style.height = "auto";
    element.style.height = `${Math.min(element.scrollHeight, 120)}px`;
  }, [text, recording]);
  const url = file?.url;
  const sent = useRef<string | null>(null);
  useEffect(
    () => () => {
      if (url && sent.current !== url) URL.revokeObjectURL(url);
    },
    [url],
  );

  async function choose(chosen?: File) {
    if (!chosen) return;
    const result = await readFile(chosen);
    if ("code" in result)
      return showToast(
        t.posts.create[result.code](result.name, result.limit),
        "error",
      );
    setFile(result);
    field.current?.focus();
  }

  const left = MAX - text.length;
  const hasText = text.trim() !== "";
  const ready = left >= 0 && (hasText || (Boolean(file) && !editing));
  function submit() {
    if (!ready) return;
    if (editing) {
      if (text === editing.body) return onDone();
      return edit.mutate(text, { onSuccess: onDone });
    }
    if (url) sent.current = url;
    sendMessage(client, {
      conversationId: chat.id,
      body: hasText ? text : null,
      replyTo: asReply(replyTo),
      ...(file && { file }),
    });
    stopTyping();
    setFile(null);
    setText("");
    onDone();
    field.current?.focus();
  }

  if (recording)
    return (
      <Recorder
        onClose={() => setRecording(false)}
        onSend={(voice) => {
          sendMessage(client, {
            conversationId: chat.id,
            body: null,
            replyTo: asReply(replyTo),
            voice,
          });
          setRecording(false);
          onDone();
        }}
      />
    );
  const bar = editing ?? replyTo;
  return (
    <form
      className="shrink-0 px-3 pt-1 pb-3 md:px-4 md:pb-4"
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}
    >
      {bar && (
        <div className="flex items-center gap-2 border-t border-line py-1 pl-2 text-sm">
          <div className="min-w-0 flex-1">
            <p className="font-semibold">
              {editing
                ? t.direct.editing
                : replyTo!.senderId === me.id
                  ? t.direct.replyYou
                  : t.direct.replyTo(nameOf(replyTo!.sender))}
            </p>
            <p className="truncate text-muted">
              {bar.body ?? t.direct.content[bar.content]}
            </p>
          </div>
          <Button
            variant="ghost"
            size="icon"
            aria-label={editing ? t.direct.voice.cancel : t.direct.cancelReply}
            onClick={onDone}
          >
            <X className="size-5" aria-hidden="true" />
          </Button>
        </div>
      )}
      {!editing && me.accountType === "BUSINESS" && (
        <ReplyPicker
          text={text}
          onPick={(body) => {
            setText(body);
            field.current?.focus();
          }}
        />
      )}
      <div className="rounded-[22px] border border-line has-[textarea:focus-visible]:border-muted">
        {file && !editing && (
          <div className="relative m-3 w-fit">
            {file.isVideo ? (
              <video
                src={file.url}
                controls
                playsInline
                aria-label={t.direct.content.VIDEO}
                className="max-h-44 max-w-full rounded-xl"
              />
            ) : (
              <img
                src={file.url}
                alt={t.direct.content.IMAGE}
                className="max-h-44 max-w-full rounded-xl"
              />
            )}
            <button
              type="button"
              aria-label={t.direct.removeFile}
              onClick={() => setFile(null)}
              className="absolute -top-3 -right-3 flex size-11 items-center justify-center"
            >
              <span className="flex size-7 items-center justify-center rounded-full border border-line bg-popover shadow">
                <X className="size-4" aria-hidden="true" />
              </span>
            </button>
          </div>
        )}
        <div className="flex items-end">
          <EmojiButton field={field} onChange={setText} />
          <textarea
            ref={field}
            rows={1}
            value={text}
            aria-label={t.direct.message}
            placeholder={t.direct.write}
            aria-invalid={left < 0 || undefined}
            onChange={(event) => setText(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Escape" && bar) {
                event.stopPropagation();
                onDone();
              } else submitOnEnter(event);
            }}
            className="max-h-30 min-h-11 min-w-0 flex-1 resize-none bg-transparent py-2.5 text-base leading-6 outline-none placeholder:text-muted md:text-[15px]"
          />
          {/* Танҳо матн ба вақт монда мешавад (R-105). */}
          {ready && hasText && !file && !bar && (
            <Button
              variant="ghost"
              size="icon"
              aria-label={t.chatExtras.schedule}
              onClick={() => setScheduling(true)}
            >
              <Clock aria-hidden="true" />
            </Button>
          )}
          {ready || hasText || editing ? (
            <button
              type="submit"
              disabled={!ready || edit.isPending}
              className="h-11 shrink-0 px-4 text-sm font-semibold text-link disabled:opacity-50"
            >
              {editing ? t.direct.save : t.direct.submit}
            </button>
          ) : (
            <span className="flex shrink-0">
              {chat.canVoice && (
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={t.direct.voice.start}
                  onClick={() => setRecording(true)}
                >
                  <Mic aria-hidden="true" />
                </Button>
              )}
              {!replyTo && <AddCard chatId={chat.id} />}
              <Button
                variant="ghost"
                size="icon"
                aria-label={t.direct.attach}
                onClick={() => picker.current?.click()}
              >
                <ImageIcon aria-hidden="true" />
              </Button>
            </span>
          )}
        </div>
      </div>
      {left <= 100 && (
        <p
          role="status"
          className={cn(
            "px-4 pt-1 text-xs",
            left < 0 ? "text-danger-ink" : "text-muted",
          )}
        >
          {t.direct.tooLong(left)}
        </p>
      )}
      {scheduling && (
        <ScheduleDialog
          chatId={chat.id}
          body={draft}
          onDone={() => {
            stopTyping();
            setText("");
          }}
          onClose={() => setScheduling(false)}
        />
      )}
      <input
        ref={picker}
        type="file"
        accept={ACCEPT}
        hidden
        onChange={(event) => {
          choose(event.target.files?.[0]);
          event.target.value = "";
        }}
      />
    </form>
  );
}

const asReply = (message: Message | null) =>
  message && {
    available: true as const,
    id: message.id,
    seq: message.seq,
    senderId: message.senderId,
    sender: message.sender,
    content: message.content,
    body: message.body,
    media: message.content === "VOICE" ? null : message.media,
  };
