"use client";

import { cn } from "cn";
import { useId, useRef } from "react";
import { useT } from "@/shared/i18n/LocaleProvider";
import { EmojiButton } from "@/shared/ui/EmojiButton";
import { submitOnCtrlEnter } from "@/shared/ui/submitOnEnter";
import { countCharacters, MAX_CAPTION } from "./captionText";

// plain: бе чорчӯба ва номи намоён, барои панели рости равзанаҳо.
export function CaptionField({
  value,
  onChange,
  plain = false,
}: {
  value: string;
  onChange: (text: string) => void;
  plain?: boolean;
}) {
  const t = useT();
  const id = useId();
  const field = useRef<HTMLTextAreaElement>(null);
  const count = countCharacters(value);
  const tooLong = count > MAX_CAPTION;
  return (
    <div>
      <label
        htmlFor={id}
        className={plain ? "sr-only" : "text-sm font-semibold"}
      >
        {t.posts.create.caption}
      </label>
      <textarea
        ref={field}
        id={id}
        rows={plain ? 7 : 6}
        value={value}
        placeholder={t.posts.create.captionHint}
        aria-invalid={tooLong}
        aria-describedby={`${id}-count`}
        className={cn(
          "w-full resize-none text-base",
          plain
            ? "bg-transparent px-4 outline-none"
            : "mt-2 rounded-xl border border-line bg-bg p-3",
        )}
        onKeyDown={submitOnCtrlEnter}
        onChange={(event) => onChange(event.target.value)}
      />
      <div
        className={cn(
          "flex items-center justify-between",
          plain && "pr-4 pl-1",
        )}
      >
        <EmojiButton field={field} onChange={onChange} />
        <p
          id={`${id}-count`}
          className={cn("text-xs", tooLong ? "text-danger-ink" : "text-muted")}
        >
          {count}/{MAX_CAPTION}
        </p>
      </div>
      {tooLong && (
        <p
          role="alert"
          className={cn("text-sm text-danger-ink", plain && "px-4")}
        >
          {t.posts.create.tooLong}
        </p>
      )}
    </div>
  );
}
