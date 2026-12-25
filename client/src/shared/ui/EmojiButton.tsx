"use client";

import { Smile } from "lucide-react";
import { Popover } from "radix-ui";
import type { RefObject } from "react";
import { flushSync } from "react-dom";
import { useT } from "@/shared/i18n/LocaleProvider";
import { Button } from "./button";

export const EMOJI =
  "😀 😂 🤣 😊 😍 😘 😎 🤩 🥰 😇 🙂 😉 😜 🤔 😴 😭 😢 😡 😱 🥳 🤗 🙄 😅 🤝 👍 👎 👏 🙏 💪 👌 ✌️ 👋 ❤️ 🧡 💛 💚 💙 💜 🖤 💔 🔥 ✨ 🎉 💯 ⭐ 🌹 ☀️ 🌙".split(
    " ",
  );

// Emoji-и худи система, бе китобхона. Ба ҷойи курсор гузошта мешавад.
export function EmojiButton({
  field,
  onChange,
}: {
  field: RefObject<HTMLTextAreaElement | null>;
  onChange: (text: string) => void;
}) {
  const t = useT();
  const insert = (emoji: string) => {
    const element = field.current;
    if (!element) return;
    const { value, selectionStart, selectionEnd } = element;
    // Матн фавран навишта мешавад, то курсор ҳангоми чопи минбаъда наҷаҳад.
    flushSync(() =>
      onChange(
        value.slice(0, selectionStart) + emoji + value.slice(selectionEnd),
      ),
    );
    const end = selectionStart + emoji.length;
    element.setSelectionRange(end, end);
  };
  return (
    <Popover.Root>
      <Popover.Trigger asChild>
        <Button variant="ghost" size="icon" aria-label={t.common.emoji}>
          <Smile aria-hidden="true" />
        </Button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          side="top"
          align="start"
          collisionPadding={8}
          aria-label={t.common.emoji}
          className="z-50 grid grid-cols-8 rounded-2xl border border-line bg-popover p-2 shadow-lg"
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            field.current?.focus();
          }}
        >
          {EMOJI.map((emoji) => (
            <button
              key={emoji}
              type="button"
              className="size-9 rounded-lg text-xl hover:bg-surface"
              onClick={() => insert(emoji)}
            >
              {emoji}
            </button>
          ))}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
