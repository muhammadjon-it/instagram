"use client";

import { cn } from "cn";
import { ArrowLeft, ArrowRight, Film, Plus, Trash2 } from "lucide-react";
import { useRef, useState } from "react";
import { useT } from "@/shared/i18n/LocaleProvider";
import { Button } from "@/shared/ui/button";
import { moveItem, removeItem, useCreate } from "./createStore";
import { MAX_FILES } from "./files";

const indexAt = (x: number, y: number) => {
  const found = document
    .elementFromPoint(x, y)
    ?.closest<HTMLElement>("[data-file]");
  return found ? Number(found.dataset.file) : null;
};

// Тартиб бо муш ё ангушт (кашидан) ва бо тугмаҳо, ки аз клавиатура низ кор мекунанд.
export function Thumbnails({ onAdd }: { onAdd: () => void }) {
  const t = useT();
  const { items, selected } = useCreate();
  const [target, setTarget] = useState<number | null>(null);
  const from = useRef<number | null>(null);
  const current = items[selected];
  return (
    <div className="flex flex-col gap-1 px-4 pb-2">
      <ul aria-label={t.posts.create.order} className="flex flex-wrap gap-2">
        {items.map((item, index) => (
          <li key={item.key}>
            <button
              type="button"
              data-file={index}
              aria-label={t.posts.create.file(index + 1, item.file.name)}
              aria-current={index === selected}
              className={cn(
                "relative flex size-14 touch-none items-center justify-center overflow-hidden rounded-lg border-2 border-transparent bg-surface select-none",
                index === selected && "border-primary",
                target === index && "border-ink opacity-60",
              )}
              onClick={() => useCreate.setState({ selected: index })}
              onPointerDown={(event) => {
                from.current = index;
                event.currentTarget.setPointerCapture(event.pointerId);
              }}
              onPointerMove={({ clientX, clientY }) => {
                if (from.current === null) return;
                const over = indexAt(clientX, clientY);
                setTarget(over === from.current ? null : over);
              }}
              onPointerUp={({ clientX, clientY }) => {
                const over = indexAt(clientX, clientY);
                if (from.current !== null && over !== null && over !== index)
                  moveItem(from.current, over);
                from.current = null;
                setTarget(null);
              }}
              onPointerCancel={() => {
                from.current = null;
                setTarget(null);
              }}
            >
              {item.isVideo ? (
                <Film aria-hidden />
              ) : (
                <img
                  src={item.url}
                  alt=""
                  draggable={false}
                  className="size-full object-cover"
                />
              )}
              <span
                aria-hidden="true"
                className="absolute right-0.5 bottom-0.5 rounded-full bg-black/60 px-1.5 text-[10px] text-white"
              >
                {index + 1}
              </span>
            </button>
          </li>
        ))}
        {items.length < MAX_FILES && (
          <li>
            <Button
              variant="outline"
              className="size-14 px-0"
              aria-label={t.posts.create.add}
              onClick={onAdd}
            >
              <Plus aria-hidden />
            </Button>
          </li>
        )}
      </ul>
      <div className="flex items-center">
        <Button
          variant="ghost"
          size="icon"
          aria-label={t.posts.create.earlier}
          disabled={selected === 0}
          onClick={() => moveItem(selected, selected - 1)}
        >
          <ArrowLeft aria-hidden />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          aria-label={t.posts.create.later}
          disabled={selected === items.length - 1}
          onClick={() => moveItem(selected, selected + 1)}
        >
          <ArrowRight aria-hidden />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          aria-label={t.posts.create.removeFile}
          onClick={() => current && removeItem(current.key)}
        >
          <Trash2 aria-hidden />
        </Button>
        <span role="status" className="ml-auto text-sm text-muted">
          {t.posts.slide(selected + 1, items.length)}
        </span>
      </div>
    </div>
  );
}
