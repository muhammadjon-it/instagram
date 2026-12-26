"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useT } from "@/shared/i18n/LocaleProvider";

// Қатори доираҳо бе скролбар: навори Stories ва Highlights дар профил.
// Тирчаҳо: чап дар аввал ва рост дар охир нестанд. Дар телефон ангушт кифоя аст.
export function Scroller({
  children,
  className,
  previous = "-left-3",
  next = "-right-3",
}: {
  children: ReactNode;
  className: string;
  // Ҷойи тирчаҳо.
  previous?: string;
  next?: string;
}) {
  const t = useT();
  const ref = useRef<HTMLUListElement>(null);
  const [edge, setEdge] = useState({ start: true, end: true });
  const measure = useCallback(() => {
    // Андоза метавонад баъди рафтан аз саҳифа ҳам ояд.
    if (!ref.current) return;
    const { scrollLeft, clientWidth, scrollWidth } = ref.current;
    const start = scrollLeft < 2;
    const end = scrollLeft + clientWidth > scrollWidth - 2;
    setEdge((old) =>
      old.start === start && old.end === end ? old : { start, end },
    );
  }, []);
  useEffect(() => {
    const observer = new ResizeObserver(measure);
    observer.observe(ref.current!);
    return () => observer.disconnect();
  }, [measure]);
  // Рӯйхат дароз шуд: саҳифаи навбатӣ омад.
  useEffect(measure, [children, measure]);
  // Ба шумораи доираҳои пурра: нимнамоён дар саҳифаи навбатӣ аввал меистад.
  const go = (side: number) => {
    const row = ref.current!;
    const [first, second] = row.children as unknown as HTMLElement[];
    const step = second.offsetLeft - first.offsetLeft;
    const shown = Math.max(1, Math.floor((row.clientWidth + 17) / step));
    row.scrollBy({ left: side * shown * step });
  };
  const arrow =
    "absolute top-11.75 z-10 flex size-6 -translate-y-1/2 items-center justify-center rounded-full bg-white text-[#0c1014] shadow-md hover:bg-white/85 max-md:hidden [@media(hover:none)]:hidden";
  return (
    <div className="relative">
      <ul
        ref={ref}
        onScroll={measure}
        className={`flex snap-x snap-mandatory overflow-x-auto [scrollbar-width:none] motion-safe:scroll-smooth ${className}`}
      >
        {children}
      </ul>
      {!edge.start && (
        <button
          type="button"
          data-arrow="previous"
          aria-label={t.stories.back}
          onClick={() => go(-1)}
          className={`${arrow} ${previous}`}
        >
          <ChevronLeft className="size-4" aria-hidden="true" />
        </button>
      )}
      {!edge.end && (
        <button
          type="button"
          data-arrow="next"
          aria-label={t.stories.forward}
          onClick={() => go(1)}
          className={`${arrow} ${next}`}
        >
          <ChevronRight className="size-4" aria-hidden="true" />
        </button>
      )}
    </div>
  );
}
