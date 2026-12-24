"use client";

import { cn } from "cn";
import { useEffect, useRef, useState } from "react";
import { useT } from "@/shared/i18n/LocaleProvider";
import { SafeLink } from "@/shared/ui/SafeLink";
import { splitCaption } from "./captionText";

// short: дар лента 2 сатр ва «бештар», дар саҳифаи пост матни пурра.
export function Caption({
  username,
  text,
  short,
}: {
  username: string;
  text: string;
  short: boolean;
}) {
  const t = useT();
  const ref = useRef<HTMLParagraphElement>(null);
  const [open, setOpen] = useState(!short);
  const [long, setLong] = useState(false);
  useEffect(() => {
    const element = ref.current;
    if (!element || open) return;
    const observer = new ResizeObserver(() =>
      setLong(element.scrollHeight > element.clientHeight + 1),
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, [open, text]);
  return (
    <div className="px-4 pt-3 text-sm md:px-1">
      <p
        ref={ref}
        className={cn(
          "break-words whitespace-pre-line",
          !open && "line-clamp-2",
        )}
      >
        <SafeLink href={`/${username}`} className="font-semibold">
          {username}
        </SafeLink>{" "}
        {splitCaption(text).map((part, i) =>
          part.href ? (
            <SafeLink key={i} href={part.href} className="text-primary">
              {part.text}
            </SafeLink>
          ) : (
            part.text
          ),
        )}
      </p>
      {short && (long || open) && (
        <button
          type="button"
          aria-expanded={open}
          className="py-1 text-muted"
          onClick={() => setOpen(!open)}
        >
          {open ? t.posts.less : t.posts.more}
        </button>
      )}
    </div>
  );
}
