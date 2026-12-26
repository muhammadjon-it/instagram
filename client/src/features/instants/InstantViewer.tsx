"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { cn } from "cn";
import {
  Camera,
  EyeOff,
  Fingerprint,
  LayoutGrid,
  LoaderCircle,
  Plus,
} from "lucide-react";
import { Popover } from "radix-ui";
import { useEffect, useRef, useState } from "react";
import { useMe } from "@/features/auth/session";
import { refreshChats } from "@/features/direct/api";
import { useFail } from "@/features/interactions/api";
import { formatAgo } from "@/shared/i18n/dates";
import { useLocale, useT } from "@/shared/i18n/LocaleProvider";
import { Avatar } from "@/shared/ui/Avatar";
import { Button } from "@/shared/ui/button";
import { EMOJI } from "@/shared/ui/EmojiButton";
import { showToast } from "@/shared/ui/toast";
import {
  openInstant,
  refreshInstants,
  replyToInstant,
  reportScreenshot,
  type Received,
} from "./api";
import {
  CloseButton,
  IconButton,
  PHOTO,
  Screen,
  ScreenHeader,
  SQUIRCLE,
} from "./Screen";

const LOOK_MS = 10_000;
// Пахши тасодуфии кӯтоҳ тамошои ягонаро намесӯзонад.
const HOLD_MS = 200;
const QUICK = ["😂", "❤️", "🤝", "🥐"];
const SPOTS = [
  "col-span-2 col-start-1 row-start-1",
  "col-span-2 col-start-3 row-start-1",
  "col-span-2 col-start-2 row-start-2",
  "col-span-2 col-start-4 row-start-2",
];

// Instant-ҳо пайи ҳам, ҳар кадом як бор (013-AC17).
export function InstantViewer({
  list,
  onClose,
  onCamera,
  onMemories,
}: {
  list: Received[];
  onClose: () => void;
  onCamera: () => void;
  onMemories: () => void;
}) {
  const t = useT();
  const [index, setIndex] = useState(0);
  const instant = list[index];
  return (
    <Screen title={t.instants.from(instant.author.username)} onClose={onClose}>
      <Look
        key={instant.id}
        instant={instant}
        left={list.length - index - 1}
        onNext={() => setIndex(index + 1)}
        onClose={onClose}
        onCamera={onCamera}
        onMemories={onMemories}
      />
    </Screen>
  );
}

// Ангушт дар экран: акс намоён. Раҳо шуд, 10 сония гузашт ё равзана тарк шуд: акс нест.
function Look({
  instant: { id, author, createdAt },
  left,
  onNext,
  onClose,
  onCamera,
  onMemories,
}: {
  instant: Received;
  left: number;
  onNext: () => void;
  onClose: () => void;
  onCamera: () => void;
  onMemories: () => void;
}) {
  const t = useT();
  const { locale } = useLocale();
  const { timeZone } = useMe();
  const client = useQueryClient();
  const [phase, setPhase] = useState<"ready" | "looking" | "seen">("ready");
  const [rest, setRest] = useState(LOOK_MS);
  const [away, setAway] = useState(false);
  const holding = useRef<ReturnType<typeof setTimeout>>(undefined);
  const open = useMutation({
    mutationFn: openInstant,
    onSettled: () => refreshInstants(client),
  });
  const url = open.data?.url;
  const visible = phase === "looking" && Boolean(url);
  // Баъди пӯшидан акс дар хотираи саҳифа ҳам намемонад.
  useEffect(
    () => () => {
      if (url) URL.revokeObjectURL(url);
    },
    [url],
  );
  useEffect(() => () => clearTimeout(holding.current), []);
  useEffect(() => {
    if (!visible) return;
    const started = performance.now();
    const timer = setInterval(() => {
      const value = LOOK_MS - (performance.now() - started);
      setRest(Math.max(0, value));
      if (value <= 0) setPhase("seen");
    }, 100);
    return () => clearInterval(timer);
  }, [visible]);
  // Браузер скриншотро намебинад, танҳо тарк кардани равзанаро: акс хира ва соҳиб огоҳ мешавад.
  useEffect(() => {
    if (!visible) return;
    let gone = false;
    const leave = () => {
      if (gone) return;
      gone = true;
      setAway(true);
      reportScreenshot(id).catch(() => {});
    };
    const back = () => gone && setPhase("seen");
    const change = () => (document.hidden ? leave() : back());
    window.addEventListener("blur", leave);
    window.addEventListener("focus", back);
    document.addEventListener("visibilitychange", change);
    return () => {
      window.removeEventListener("blur", leave);
      window.removeEventListener("focus", back);
      document.removeEventListener("visibilitychange", change);
    };
  }, [visible, id]);

  function look() {
    setPhase("looking");
    open.mutate(id);
  }
  function release() {
    clearTimeout(holding.current);
    if (phase === "looking") setPhase("seen");
  }
  const seen = phase === "seen";
  return (
    <>
      <ScreenHeader
        end={
          visible ? (
            <span className="px-3 text-lg font-semibold tabular-nums">
              {Math.ceil(rest / 1000)}
            </span>
          ) : (
            <>
              <IconButton
                aria-label={t.instants.archiveOpen}
                onClick={onMemories}
              >
                <LayoutGrid className="size-6" aria-hidden="true" />
              </IconButton>
              <IconButton aria-label={t.instants.new} onClick={onCamera}>
                <Camera className="size-6" aria-hidden="true" />
              </IconButton>
            </>
          )
        }
      >
        <CloseButton />
      </ScreenHeader>
      <span
        className={cn(
          "mx-4 h-1 shrink-0 overflow-hidden rounded-full bg-white/30",
          !visible && "invisible",
        )}
      >
        <span
          className="block h-full rounded-full bg-white transition-[width] duration-100 ease-linear"
          style={{ width: `${(rest / LOOK_MS) * 100}%` }}
        />
      </span>
      <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-4 overflow-hidden px-6 py-4">
        <div className="relative aspect-square w-full max-w-[42dvh]">
          {/* Аксҳои навбатӣ то кушодан пинҳонанд, танҳо шумораашон намоён аст. */}
          {left > 1 && (
            <span
              className={cn(
                "absolute inset-0 translate-x-3 -translate-y-4 rotate-6 bg-white/25",
                SQUIRCLE,
              )}
            />
          )}
          {left > 0 && (
            <span
              className={cn(
                "absolute inset-0 translate-x-1.5 -translate-y-2 rotate-3 bg-white/45",
                SQUIRCLE,
              )}
            />
          )}
          {open.isError || seen ? (
            <div
              className={cn(
                PHOTO,
                "flex flex-col items-center justify-center gap-4 p-8 text-center",
              )}
            >
              <EyeOff className="size-10 text-white/60" aria-hidden="true" />
              <p role={open.isError ? "alert" : "status"}>
                {open.isError ? t.instants.gone : t.instants.seenOnce}
              </p>
              <Button size="profile" onClick={left ? onNext : onClose}>
                {left ? t.instants.next(left) : t.common.close}
              </Button>
            </div>
          ) : (
            <button
              type="button"
              aria-label={t.instants.hold}
              onContextMenu={(event) => event.preventDefault()}
              onPointerDown={(event) => {
                if (phase !== "ready" || event.button) return;
                event.currentTarget.setPointerCapture(event.pointerId);
                clearTimeout(holding.current);
                holding.current = setTimeout(look, HOLD_MS);
              }}
              onPointerUp={release}
              onPointerCancel={release}
              onKeyDown={(event) => {
                if (![" ", "Enter"].includes(event.key)) return;
                event.preventDefault();
                if (!event.repeat && phase === "ready") look();
              }}
              onKeyUp={(event) =>
                [" ", "Enter"].includes(event.key) && release()
              }
              className={cn(
                PHOTO,
                "block touch-none select-none [-webkit-touch-callout:none]",
              )}
            >
              {visible ? (
                <>
                  <img
                    src={url}
                    alt={open.data?.caption ?? t.instants.from(author.username)}
                    draggable={false}
                    className={cn(
                      "absolute inset-0 size-full object-cover",
                      away && "scale-110 blur-3xl",
                    )}
                  />
                  {open.data?.caption && !away && (
                    <span className="absolute inset-x-6 top-1/2 -translate-y-1/2 rounded-2xl bg-black/50 px-4 py-3 text-base font-semibold break-words">
                      {open.data.caption}
                    </span>
                  )}
                </>
              ) : (
                <span className="flex size-full flex-col items-center justify-center gap-3 bg-linear-to-tr from-[#7a5a00] via-[#8f0a43] to-[#3f1f8f] p-8">
                  {phase === "looking" ? (
                    <LoaderCircle
                      className="size-8 animate-spin"
                      aria-hidden="true"
                    />
                  ) : (
                    <>
                      <Fingerprint
                        className="size-14 animate-pulse motion-reduce:animate-none"
                        aria-hidden="true"
                      />
                      <span className="text-lg font-semibold">
                        {t.instants.hold}
                      </span>
                      <span>{t.instants.holdHint}</span>
                    </>
                  )}
                </span>
              )}
            </button>
          )}
        </div>
        <p className="flex max-w-full min-w-0 items-center gap-2">
          <Avatar
            name={author.username}
            mediaId={author.avatarMediaId}
            className="size-8 text-xs"
          />
          <span className="truncate font-semibold">{author.username}</span>
          <span className="shrink-0 text-white/70">
            {formatAgo(new Date(createdAt), locale, undefined, timeZone)}
          </span>
        </p>
      </div>
      {/* Ҷавоб танҳо баъди дидан мумкин аст (013-AC20). */}
      <Reply
        id={id}
        name={author.username}
        disabled={!seen || open.isError || !open.data}
      />
    </>
  );
}

// Emoji ё матн: паёми оддии Direct (013-AC20).
function Reply({
  id,
  name,
  disabled,
}: {
  id: string;
  name: string;
  disabled: boolean;
}) {
  const t = useT();
  const client = useQueryClient();
  const [text, setText] = useState("");
  const [picking, setPicking] = useState(false);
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
  const react = (emoji: string, className: string) => (
    <button
      key={emoji}
      type="button"
      disabled={disabled || send.isPending}
      aria-label={t.instants.react(emoji)}
      onClick={() => {
        setPicking(false);
        send.mutate(emoji);
      }}
      className={cn("disabled:opacity-50", className)}
    >
      {emoji}
    </button>
  );
  const round =
    "flex size-12 items-center justify-center rounded-full bg-white/10 text-2xl";
  return (
    <div className="flex shrink-0 flex-col items-center gap-3 px-4 pb-4">
      {/* Ду сатри шахматӣ, мисли барнома. */}
      <div className="grid grid-cols-[repeat(6,--spacing(9))] justify-items-center gap-y-1">
        {QUICK.map((emoji, index) => react(emoji, cn(round, SPOTS[index])))}
        <Popover.Root open={picking} onOpenChange={setPicking}>
          <Popover.Trigger asChild>
            <button
              type="button"
              disabled={disabled}
              aria-label={t.common.emoji}
              className={cn(
                round,
                "col-span-2 col-start-5 row-start-1 disabled:opacity-50",
              )}
            >
              <Plus className="size-6" aria-hidden="true" />
            </button>
          </Popover.Trigger>
          <Popover.Portal>
            <Popover.Content
              side="top"
              collisionPadding={8}
              data-theme="dark"
              aria-label={t.common.emoji}
              className="z-50 grid grid-cols-8 rounded-2xl border border-line bg-popover p-2 shadow-lg"
            >
              {EMOJI.map((emoji) =>
                react(emoji, "size-9 rounded-lg text-xl hover:bg-surface"),
              )}
            </Popover.Content>
          </Popover.Portal>
        </Popover.Root>
      </div>
      <form
        className="flex w-full items-center rounded-full bg-white/10 pl-4 has-[input:focus-visible]:outline-2 has-[input:focus-visible]:outline-white"
        onSubmit={(event) => {
          event.preventDefault();
          if (text.trim() && !send.isPending) send.mutate(text.trim());
        }}
      >
        <input
          value={text}
          disabled={disabled}
          maxLength={1000}
          aria-label={t.instants.replyTo(name)}
          placeholder={t.instants.replyTo(name)}
          onChange={(event) => setText(event.target.value)}
          className="h-12 min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-white/70"
        />
        {text.trim() && (
          <button
            type="submit"
            disabled={send.isPending}
            className="h-12 shrink-0 px-4 font-semibold disabled:opacity-50"
          >
            {t.instants.replySend}
          </button>
        )}
      </form>
    </div>
  );
}
