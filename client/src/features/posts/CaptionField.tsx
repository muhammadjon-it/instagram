"use client";

import { useId } from "react";
import { useT } from "@/shared/i18n/LocaleProvider";
import { countCharacters, MAX_CAPTION } from "./captionText";

export function CaptionField({
  value,
  onChange,
}: {
  value: string;
  onChange: (text: string) => void;
}) {
  const t = useT();
  const id = useId();
  const count = countCharacters(value);
  const tooLong = count > MAX_CAPTION;
  return (
    <div>
      <label htmlFor={id} className="text-sm font-semibold">
        {t.posts.create.caption}
      </label>
      <textarea
        id={id}
        rows={6}
        value={value}
        placeholder={t.posts.create.captionHint}
        aria-invalid={tooLong}
        aria-describedby={`${id}-count`}
        className="mt-2 w-full resize-none rounded-xl border border-line bg-bg p-3 text-base"
        onChange={(event) => onChange(event.target.value)}
      />
      <p
        id={`${id}-count`}
        className={`text-right text-xs ${tooLong ? "text-danger-ink" : "text-muted"}`}
      >
        {count}/{MAX_CAPTION}
      </p>
      {tooLong && (
        <p role="alert" className="text-sm text-danger-ink">
          {t.posts.create.tooLong}
        </p>
      )}
    </div>
  );
}
