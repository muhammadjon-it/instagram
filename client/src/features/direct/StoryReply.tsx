"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRef, useState } from "react";
import { api, type ApiError } from "@/shared/api/client";
import { useT } from "@/shared/i18n/LocaleProvider";
import { showToast } from "@/shared/ui/toast";
import { refreshChats } from "./api";

// Ҷавоб ба Story паёми Direct мешавад (009-AC28). Ҳангоми навиштан Story меистад.
export function StoryReply({
  storyId,
  username,
  onTyping,
  onError,
}: {
  storyId: string;
  username: string;
  onTyping: (typing: boolean) => void;
  onError: (error: ApiError) => void;
}) {
  const t = useT();
  const client = useQueryClient();
  const [text, setText] = useState("");
  const [focused, setFocused] = useState(false);
  const field = useRef<HTMLInputElement>(null);
  const last = useRef({ text: "", key: "" });
  const send = useMutation({
    mutationFn: (body: string) => {
      if (last.current.text !== body)
        last.current = { text: body, key: crypto.randomUUID() };
      return api(`/stories/${storyId}/reply`, {
        method: "POST",
        body: { body, clientMessageId: last.current.key },
      });
    },
    onSuccess() {
      last.current = { text: "", key: "" };
      setText("");
      field.current?.blur();
      showToast(t.direct.story.sent);
      refreshChats(client);
    },
    onError,
  });
  const label = t.direct.story.reply(username);
  return (
    <form
      className="flex h-11 min-w-0 flex-1 items-center rounded-full border border-white/70 pl-4 has-[input:focus-visible]:border-white"
      onSubmit={(event) => {
        event.preventDefault();
        if (text.trim() && !send.isPending) send.mutate(text);
      }}
    >
      <input
        ref={field}
        value={text}
        maxLength={1000}
        aria-label={label}
        placeholder={label}
        enterKeyHint="send"
        onChange={(event) => setText(event.target.value)}
        onFocus={() => {
          setFocused(true);
          onTyping(true);
        }}
        onBlur={() => {
          setFocused(false);
          // Матни нимкора: Story меистад, то он гум нашавад.
          onTyping(Boolean(text.trim()) && !send.isSuccess);
        }}
        onKeyDown={(event) => {
          if (event.key !== "Escape") return;
          event.stopPropagation();
          setText("");
          onTyping(false);
          event.currentTarget.blur();
        }}
        className="h-full min-w-0 flex-1 bg-transparent text-base text-white outline-none placeholder:text-white/85 md:text-sm"
      />
      {(focused || text) && (
        <button
          type="submit"
          disabled={!text.trim() || send.isPending}
          // Пахш фокусро намегирад, вагарна Story пеш аз фиристодан ба роҳ медарояд.
          onPointerDown={(event) => event.preventDefault()}
          className="h-11 shrink-0 px-4 text-sm font-semibold disabled:opacity-60"
        >
          {t.direct.submit}
        </button>
      )}
    </form>
  );
}
