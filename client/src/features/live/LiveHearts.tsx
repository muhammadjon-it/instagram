"use client";

import { useEffect, useRef } from "react";
import { onHearts } from "./session";

const COLORS = ["#ff3040", "#f9ce34", "#ee2a7b", "#6228d7", "#4a5df9"];
const MOST = 12; // дар як сония зиёд аз ин дар экран фарқ надорад

// Дилҳо аз поён ба боло парвоз мекунанд. Барои «ҳаракати кам» намебароянд (015-AC15).
export function LiveHearts() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(
    () =>
      onHearts((count) => {
        const box = ref.current;
        if (
          !box ||
          matchMedia("(prefers-reduced-motion: reduce)").matches ||
          document.hidden
        )
          return;
        for (let i = 0; i < Math.min(count, MOST); i += 1) {
          const heart = document.createElement("span");
          heart.textContent = "♥";
          heart.style.cssText = `position:absolute;bottom:0;right:${Math.random() * 48}px;font-size:${22 + Math.random() * 14}px;color:${COLORS[Math.floor(Math.random() * COLORS.length)]}`;
          box.append(heart);
          const side = (Math.random() - 0.5) * 60;
          heart.animate(
            [
              { transform: "translate(0,0) scale(.4)", opacity: 0 },
              { opacity: 1, offset: 0.15 },
              { transform: `translate(${side}px,-260px)`, opacity: 0 },
            ],
            {
              duration: 1800 + Math.random() * 900,
              delay: Math.random() * 900,
              easing: "ease-out",
              fill: "both",
            },
          ).onfinish = () => heart.remove();
        }
      }),
    [],
  );
  return (
    <div
      ref={ref}
      aria-hidden="true"
      className="pointer-events-none absolute right-3 bottom-20 z-10 h-72 w-20"
    />
  );
}
