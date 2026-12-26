"use client";

import { cn } from "cn";
import { ArrowLeft, Search, X } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ExploreGrid } from "@/features/explore/ExploreGrid";
import { useT } from "@/shared/i18n/LocaleProvider";
import { Button } from "@/shared/ui/button";
import { Input } from "@/shared/ui/input";
import { SearchHistory } from "./SearchHistory";
import { SearchResults } from "./SearchResults";
import { isType, TYPES, type SearchType } from "./useSearch";

const PAUSE = 300;

// Майдони ҷустуҷӯ дар болои Explore (R-052). Матн ва филтр дар суроғаанд, то «бозгашт» аз профил натиҷаро баргардонад.
export function SearchPage() {
  const t = useT();
  const params = useSearchParams();
  const q = params.get("q") ?? "";
  const param = params.get("type");
  const type = isType(param) ? param : "top";
  const [text, setText] = useState(q);
  const [open, setOpen] = useState(q !== "");
  const input = useRef<HTMLInputElement>(null);
  // Он чи мо ба суроға навиштем. useSearchParams аз он каме дертар нав мешавад.
  const written = useRef({ q, type });

  const write = (nextQ: string, nextType: SearchType) => {
    written.current = { q: nextQ, type: nextType };
    const next = new URLSearchParams();
    if (nextQ) next.set("q", nextQ);
    if (nextQ && nextType !== "top") next.set("type", nextType);
    // Баъди бастани ҷустуҷӯ шабака дар ҳамон филтр мемонад (012-AC23).
    const filter = new URLSearchParams(window.location.search).get("filter");
    if (filter) next.set("filter", filter);
    // Бе дархост ба сервер: Next.js ин тағйирро ба useSearchParams мерасонад.
    window.history.replaceState(
      null,
      "",
      `/explore${next.size ? `?${next}` : ""}`,
    );
  };

  // Чоп 300 мс таваққуф кард.
  useEffect(() => {
    const value = text.trim();
    if (value === written.current.q) return;
    const timer = setTimeout(
      () => {
        // Дар ин муддат филтр пахш шуда метавонад: он аллакай матнро навиштааст.
        if (value !== written.current.q) write(value, written.current.type);
      },
      value ? PAUSE : 0,
    );
    return () => clearTimeout(timer);
  }, [text]);

  // Суроға аз берун иваз шуд, масалан бо банди менюи Search.
  useEffect(() => {
    const now = new URLSearchParams(window.location.search).get("q") ?? "";
    if (now === written.current.q) return;
    written.current = { q: now, type };
    setText(now);
    setOpen(now !== "");
  }, [q, type]);

  const close = () => {
    setText("");
    write("", type);
    setOpen(false);
    input.current?.blur();
  };
  // Матни нав ҳанӯз ба суроға нарасидааст: натиҷаи матни пешина нишон дода намешавад.
  const ready = q !== "" && q === text.trim();
  return (
    <div
      className="mx-auto w-full max-w-[935px] pt-4 pb-6 md:pt-6"
      onKeyDown={(event) => {
        // Esc дар равзанаи болоӣ (Clear All, пост) танҳо онро мебандад.
        if (
          event.key === "Escape" &&
          open &&
          !event.defaultPrevented &&
          event.currentTarget.contains(event.target as Node)
        )
          close();
      }}
    >
      <h1 className="sr-only">{t.search.title}</h1>
      <div
        role="search"
        className="mx-auto flex max-w-[590px] items-center gap-1 px-4 md:px-0"
      >
        {open && (
          <Button
            variant="ghost"
            size="icon"
            aria-label={t.search.back}
            onClick={close}
          >
            <ArrowLeft aria-hidden="true" />
          </Button>
        )}
        <div className="relative flex-1">
          <Search
            className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted"
            aria-hidden="true"
          />
          <Input
            ref={input}
            role="searchbox"
            aria-label={t.search.placeholder}
            placeholder={t.search.placeholder}
            maxLength={100}
            autoComplete="off"
            enterKeyHint="search"
            className="h-10 rounded-full border-transparent bg-surface pr-11 pl-10"
            value={text}
            onFocus={() => setOpen(true)}
            onChange={(event) => setText(event.target.value)}
          />
          {text && (
            <button
              type="button"
              aria-label={t.search.clear}
              onClick={() => {
                setText("");
                input.current?.focus();
              }}
              className="absolute inset-y-0 right-0 flex w-11 items-center justify-center rounded-full"
            >
              <X className="size-4" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>
      {!open ? (
        <ExploreGrid onSearch={() => input.current?.focus()} />
      ) : text.trim() ? (
        <div className="mx-auto max-w-[590px]">
          <div
            role="group"
            aria-label={t.search.filters}
            className="flex gap-2 overflow-x-auto px-4 py-3 md:px-0"
          >
            {TYPES.map((name) => (
              <button
                key={name}
                type="button"
                aria-pressed={type === name}
                onClick={() => write(text.trim(), name)}
                className={cn(
                  "h-8 shrink-0 rounded-full px-4 text-sm font-semibold",
                  type === name
                    ? "bg-ink text-bg"
                    : "bg-secondary hover:bg-line",
                )}
              >
                {t.search.types[name]}
              </button>
            ))}
          </div>
          <SearchResults key={`${type} ${q}`} q={ready ? q : ""} type={type} />
        </div>
      ) : (
        <div className="mx-auto max-w-[590px]">
          <SearchHistory />
        </div>
      )}
    </div>
  );
}
