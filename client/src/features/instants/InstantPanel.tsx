"use client";

import { Camera, Images, X } from "lucide-react";
import { useRef, useState } from "react";
import { useT } from "@/shared/i18n/LocaleProvider";
import { Avatar } from "@/shared/ui/Avatar";
import { Button } from "@/shared/ui/button";
import { useInstants, type Received } from "./api";
import { InstantCamera } from "./InstantCamera";
import { InstantMemories } from "./InstantMemories";
import { InstantViewer } from "./InstantViewer";

const HIDDEN = "instants-hidden";
const SWIPE = 80;

const readHidden = () =>
  typeof window !== "undefined" && localStorage.getItem(HIDDEN) === "1";

// Болои чатҳо, танҳо дар телефон (R-136): дӯстоне, ки Instant-и надида доранд, ва тугмаи камера.
export function InstantPanel() {
  const t = useT();
  const { data } = useInstants();
  const [hidden, setHidden] = useState(readHidden);
  // Рӯйхат ҳангоми кушодан гирифта мешавад: баъди ҳар дидан сервер онро кӯтоҳ мекунад.
  const [screen, setScreen] = useState<
    "camera" | "memories" | Received[] | null
  >(null);
  const authors = new Map<string, Received[]>();
  for (const instant of data?.instants ?? [])
    authors.set(instant.author.id, [
      ...(authors.get(instant.author.id) ?? []),
      instant,
    ]);
  const hide = (value: boolean) => {
    setHidden(value);
    localStorage.setItem(HIDDEN, value ? "1" : "0");
  };
  return (
    <div className="md:hidden">
      {data && !hidden && authors.size > 0 && (
        <Panel
          lists={[...authors.values()]}
          onOpen={setScreen}
          onHide={() => hide(true)}
        />
      )}
      <div className="absolute right-4 bottom-4 z-10 max-md:bottom-(--nav) flex flex-col items-center gap-3">
        {data && hidden && (
          <Button
            variant="secondary"
            size="icon"
            aria-label={t.instants.show}
            onClick={() => hide(false)}
            className="relative shadow-lg"
          >
            <Images aria-hidden="true" />
            {data.instants.length > 0 && (
              <span className="absolute -top-1 -right-1 min-w-5 rounded-full bg-badge px-1 text-center text-[11px] leading-5 font-semibold text-white">
                {data.instants.length}
              </span>
            )}
          </Button>
        )}
        <button
          type="button"
          aria-label={t.instants.new}
          onClick={() => setScreen("camera")}
          className="flex size-15 -rotate-6 items-center justify-center rounded-[22px] bg-ink text-bg shadow-lg transition-transform active:scale-90"
        >
          <Camera className="size-7" aria-hidden="true" />
        </button>
      </div>
      {screen === "camera" && (
        <InstantCamera
          onClose={() => setScreen(null)}
          onView={setScreen}
          onMemories={() => setScreen("memories")}
        />
      )}
      {screen === "memories" && (
        <InstantMemories
          onBack={() => setScreen("camera")}
          onStack={
            data?.instants.length ? () => setScreen(data.instants) : undefined
          }
        />
      )}
      {Array.isArray(screen) && (
        <InstantViewer
          list={screen}
          onClose={() => setScreen(null)}
          onCamera={() => setScreen("camera")}
          onMemories={() => setScreen("memories")}
        />
      )}
    </div>
  );
}

function Panel({
  lists,
  onOpen,
  onHide,
}: {
  lists: Received[][];
  onOpen: (list: Received[]) => void;
  onHide: () => void;
}) {
  const t = useT();
  const row = useRef<HTMLUListElement>(null);
  const start = useRef<{ x: number; y: number } | null>(null);
  const moved = useRef(false);
  const [shift, setShift] = useState(0);
  // Свайп ба рост танҳо аз аввали рӯйхат: дар миёнааш он рӯйхатро варақ мезанад.
  const begin = (x: number, y: number) => {
    moved.current = false;
    start.current = row.current?.scrollLeft ? null : { x, y };
  };
  const move = (x: number, y: number) => {
    if (!start.current) return;
    const dx = x - start.current.x;
    if (dx < 8 || dx < Math.abs(y - start.current.y)) return setShift(0);
    moved.current = true;
    setShift(dx);
  };
  const end = () => {
    if (shift > SWIPE) onHide();
    setShift(0);
    start.current = null;
  };
  return (
    <section
      aria-label={t.instants.title}
      onTouchStart={({ touches }) =>
        begin(touches[0].clientX, touches[0].clientY)
      }
      onTouchMove={({ touches }) =>
        move(touches[0].clientX, touches[0].clientY)
      }
      onTouchEnd={end}
      onTouchCancel={end}
      onPointerDown={(event) =>
        event.pointerType === "mouse" && begin(event.clientX, event.clientY)
      }
      onPointerMove={(event) =>
        event.pointerType === "mouse" && move(event.clientX, event.clientY)
      }
      onPointerUp={(event) => event.pointerType === "mouse" && end()}
      onPointerLeave={(event) => event.pointerType === "mouse" && end()}
      onDragStart={(event) => event.preventDefault()}
      onClickCapture={(event) => {
        if (moved.current) event.stopPropagation();
        moved.current = false;
      }}
      style={{
        translate: `${shift}px`,
        opacity: 1 - Math.min(shift / 300, 0.7),
      }}
      className={
        shift ? "select-none" : "transition-[translate,opacity] duration-200"
      }
    >
      <div className="flex items-center justify-between pr-2 pl-4">
        <h2 className="font-bold">{t.instants.title}</h2>
        <Button
          variant="ghost"
          size="icon"
          aria-label={t.instants.hide}
          onClick={onHide}
        >
          <X className="text-muted" aria-hidden="true" />
        </Button>
      </div>
      <ul
        ref={row}
        className="flex gap-3 overflow-x-auto px-4 pb-2 [scrollbar-width:none]"
      >
        {lists.map((list) => {
          const { author } = list[0];
          return (
            <li key={author.id} className="shrink-0">
              <button
                type="button"
                aria-label={t.instants.count(author.username, list.length)}
                onClick={() => onOpen(list)}
                className="flex w-18 flex-col items-center gap-1.5 rounded-xl py-1 text-xs -outline-offset-2"
              >
                <span className="relative rounded-full bg-linear-to-tr from-[#ffd600] via-[#ff0069] to-[#7638fa] p-0.75">
                  <Avatar
                    name={author.username}
                    mediaId={author.avatarMediaId}
                    className="size-15 border-2 border-bg text-xl"
                  />
                  {list.length > 1 && (
                    <span className="absolute -top-1 -right-1 min-w-5 rounded-full bg-badge px-1 text-center text-[11px] leading-5 font-semibold text-white">
                      {list.length}
                    </span>
                  )}
                </span>
                <span className="w-full truncate text-center">
                  {author.username}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
