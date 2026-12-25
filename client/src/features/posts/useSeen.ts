import {
  useEffect,
  useEffectEvent,
  useRef,
  useState,
  type RefObject,
} from "react";
import { useMe } from "@/features/auth/session";
import { usePageVisible } from "@/features/reels/useMedia";
import { api } from "@/shared/api/client";
import type { Post } from "./api";

const HALF = 0.5;
const ENOUGH = 1000;

// Тамошои акс ё карусел: нисфаш 1 сония дар экран буд (R-023, 011-AC10).
// Барои тамошои дигар пост бояд аз экран пурра равад ва баргардад.
export function useSeen(
  post: Post,
  target: RefObject<HTMLElement | null>,
  isVideo: boolean, // видеоро плеер худаш мешуморад
) {
  const me = useMe();
  const visible = usePageVisible();
  const [place, setPlace] = useState<"away" | "edge" | "shown">("away");
  const counted = useRef(false);
  const enabled =
    !isVideo && post.state === "PUBLISHED" && post.authorId !== me.id;
  useEffect(() => {
    if (!enabled || !target.current) return;
    const observer = new IntersectionObserver(
      (entries) => {
        const { isIntersecting, intersectionRatio } = entries.at(-1)!;
        setPlace(
          !isIntersecting
            ? "away"
            : intersectionRatio >= HALF
              ? "shown"
              : "edge",
        );
      },
      { threshold: [0, HALF] },
    );
    observer.observe(target.current);
    return () => observer.disconnect();
  }, [enabled, target]);
  const record = useEffectEvent(() => {
    counted.current = true;
    // Омор ба хондани лента халал намерасонад.
    api(`/posts/${post.id}/views`, { method: "POST" }).catch(() => {});
  });
  useEffect(() => {
    if (place === "away") counted.current = false;
    if (place !== "shown" || !visible || counted.current) return;
    const timer = setTimeout(record, ENOUGH);
    return () => clearTimeout(timer);
  }, [place, visible]);
}
