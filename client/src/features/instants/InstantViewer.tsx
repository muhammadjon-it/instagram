"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { refreshChats } from "@/features/direct/api";
import { useFail } from "@/features/interactions/api";
import { useT } from "@/shared/i18n/LocaleProvider";
import { Button } from "@/shared/ui/button";
import { Dialog, DialogContent } from "@/shared/ui/dialog";
import { showToast } from "@/shared/ui/toast";
import {
  INSTANTS_KEY,
  openInstant,
  replyToInstant,
  type Received,
} from "./api";

const QUICK = ["❤️", "😂", "😮", "😍", "🔥", "👏"];

// Instant-ҳои як дӯст пайи ҳам. Ҳар кадом танҳо як бор кушода мешавад (013-AC17).
export function InstantViewer({
  list,
  onClose,
}: {
  list: Received[];
  onClose: () => void;
}) {
  const t = useT();
  const client = useQueryClient();
  const [index, setIndex] = useState(0);
  const { id, author } = list[index];
  const isLast = index === list.length - 1;
  const [shown, setShown] = useState<{
    url: string;
    caption: string | null;
  } | null>(null);
  const url = shown?.url;
  // Баъди пӯшидан акс дар хотираи саҳифа ҳам намемонад.
  useEffect(
    () => () => {
      if (url) URL.revokeObjectURL(url);
    },
    [url],
  );
  const open = useMutation({
    mutationFn: openInstant,
    onSuccess: setShown,
    onSettled: () => client.invalidateQueries({ queryKey: INSTANTS_KEY }),
  });
  const next = () => {
    setShown(null);
    open.reset();
    setIndex(index + 1);
  };
  return (
    <Dialog open onOpenChange={(value) => !value && onClose()}>
      <DialogContent
        title={t.instants.from(author.username)}
        className="md:w-[420px]"
      >
        <div className="flex flex-col gap-4 p-4 text-sm">
          {shown ? (
            <>
              <figure className="flex flex-col gap-2">
                <img
                  src={shown.url}
                  alt={shown.caption ?? t.instants.from(author.username)}
                  className="max-h-[60dvh] w-full rounded-2xl bg-black object-contain"
                />
                {shown.caption && (
                  <figcaption className="text-center break-words">
                    {shown.caption}
                  </figcaption>
                )}
              </figure>
              <ReplyForm key={id} id={id} />
            </>
          ) : open.isError ? (
            <p role="alert" className="py-10 text-center">
              {t.instants.gone}
            </p>
          ) : (
            <div className="flex flex-col items-center gap-4 py-10 text-center">
              <p className="text-muted">{t.instants.once}</p>
              <Button
                autoFocus
                size="profile"
                pending={open.isPending}
                onClick={() => open.mutate(id)}
              >
                {t.instants.open}
              </Button>
            </div>
          )}
          {(shown || open.isError) && !isLast && (
            <Button size="profile" variant="secondary" onClick={next}>
              {t.instants.next}
            </Button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

// Emoji ё матн: паёми оддии Direct (013-AC20).
function ReplyForm({ id }: { id: string }) {
  const t = useT();
  const client = useQueryClient();
  const [text, setText] = useState("");
  const last = useRef({ text: "", key: "" });
  const send = useMutation({
    mutationFn: (body: string) => {
      if (last.current.text !== body)
        last.current = { text: body, key: crypto.randomUUID() };
      return replyToInstant(id, body, last.current.key);
    },
    onSuccess() {
      last.current = { text: "", key: "" };
      setText("");
      showToast(t.instants.replied);
      refreshChats(client);
    },
    onError: useFail(),
  });
  return (
    <>
      <div className="flex justify-between">
        {QUICK.map((emoji) => (
          <button
            key={emoji}
            type="button"
            disabled={send.isPending}
            aria-label={t.instants.react(emoji)}
            onClick={() => send.mutate(emoji)}
            className="size-11 rounded-full text-2xl hover:bg-surface disabled:opacity-50"
          >
            {emoji}
          </button>
        ))}
      </div>
      <form
        className="flex items-center rounded-full border border-line pl-4 has-[input:focus-visible]:border-muted"
        onSubmit={(event) => {
          event.preventDefault();
          if (text.trim() && !send.isPending) send.mutate(text.trim());
        }}
      >
        <input
          value={text}
          maxLength={1000}
          aria-label={t.instants.reply}
          placeholder={t.instants.reply}
          onChange={(event) => setText(event.target.value)}
          className="h-11 min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-muted md:text-sm"
        />
        <button
          type="submit"
          disabled={!text.trim() || send.isPending}
          className="h-11 shrink-0 px-4 font-semibold text-link disabled:opacity-50"
        >
          {t.instants.replySend}
        </button>
      </form>
    </>
  );
}
