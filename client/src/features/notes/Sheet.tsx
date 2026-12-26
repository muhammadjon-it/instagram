"use client";

import { cn } from "cn";
import { Search } from "lucide-react";
import { Dialog } from "radix-ui";
import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type PointerEvent,
  type ReactNode,
} from "react";
import { useT } from "@/shared/i18n/LocaleProvider";

const LEAVE_MS = 200;
// Аз ин дуртар кашида шавад, варақ пӯшида мешавад, вагарна ба ҷояш бармегардад.
const PULL = 110;

// Варақ дар дохили экрани Note кушода мешавад, на дар тамоми равзанаи компютер.
export const SheetRoot = createContext<HTMLElement | null>(null);

export function Sheet({
  title,
  full = false,
  onClose,
  children,
}: {
  title: string;
  full?: boolean;
  onClose: () => void;
  children: ReactNode;
}) {
  const t = useT();
  const container = useContext(SheetRoot);
  // Масофаи кашидан бо px. null: ангушт дар варақ нест.
  const [pulled, setPulled] = useState<number | null>(null);
  const [leaving, setLeaving] = useState(false);
  const start = useRef({ y: 0, time: 0 });
  const moved = useRef(false);
  useEffect(() => {
    if (!leaving) return;
    const timer = setTimeout(onClose, LEAVE_MS);
    return () => clearTimeout(timer);
  }, [leaving, onClose]);
  const leave = () => setLeaving(true);
  function release(event: PointerEvent) {
    if (pulled === null) return;
    const quick = pulled / (event.timeStamp - start.current.time) > 0.5;
    if (pulled > PULL || (pulled > 20 && quick)) leave();
    setPulled(null);
  }
  return (
    <Dialog.Root open onOpenChange={(open) => !open && leave()}>
      <Dialog.Portal container={container}>
        <Dialog.Overlay
          className={cn(
            "absolute inset-0 z-20 bg-black/50 transition-opacity duration-200",
            leaving && "opacity-0",
          )}
        />
        <Dialog.Content
          aria-describedby={undefined}
          onOpenAutoFocus={(event) => {
            event.preventDefault();
            (event.currentTarget as HTMLElement).focus();
          }}
          style={{
            translate: leaving
              ? "0 100%"
              : pulled
                ? `0 ${pulled}px`
                : undefined,
          }}
          className={cn(
            "absolute inset-x-0 bottom-0 z-20 flex flex-col rounded-t-[36px] bg-popover text-ink outline-none starting:translate-y-full",
            pulled === null &&
              "transition-transform duration-200 motion-reduce:transition-none",
            full ? "top-8" : "max-h-[70%]",
          )}
        >
          <Dialog.Title className="sr-only">{title}</Dialog.Title>
          {/* Пахш ё кашидан ба поён варақро мепӯшад. */}
          <button
            type="button"
            aria-label={t.common.close}
            onPointerDown={(event) => {
              if (event.button) return;
              event.currentTarget.setPointerCapture(event.pointerId);
              start.current = { y: event.clientY, time: event.timeStamp };
              moved.current = false;
              setPulled(0);
            }}
            onPointerMove={(event) => {
              if (pulled === null) return;
              const y = Math.max(0, event.clientY - start.current.y);
              if (y > 5) moved.current = true;
              setPulled(y);
            }}
            onPointerUp={release}
            onPointerCancel={() => setPulled(null)}
            onClick={() => {
              if (!moved.current) leave();
              moved.current = false;
            }}
            className="flex h-9 w-full shrink-0 cursor-grab touch-none items-center justify-center rounded-t-[36px] -outline-offset-4 active:cursor-grabbing"
          >
            <span className="h-1 w-9 rounded-full bg-muted" />
          </button>
          {children}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

export const SearchField = ({
  value,
  label,
  onChange,
}: {
  value: string;
  label: string;
  onChange: (value: string) => void;
}) => (
  <label className="mx-3.5 flex h-10 shrink-0 items-center gap-4 rounded-xl bg-ink/8 px-3.5 text-muted">
    <Search className="size-4.5 shrink-0" aria-hidden="true" />
    <input
      type="search"
      value={value}
      aria-label={label}
      placeholder={label}
      onChange={(event) => onChange(event.target.value)}
      className="h-full min-w-0 flex-1 bg-transparent text-base text-ink outline-none placeholder:text-muted"
    />
  </label>
);
