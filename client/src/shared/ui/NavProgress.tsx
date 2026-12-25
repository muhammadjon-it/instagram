"use client";

import { useLinkStatus } from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { create } from "zustand";

// links: чанд пайванди пахшшуда ҷавобро интизор аст. opening: гузариш аз код, бе пайванд.
const useNavigations = create(() => ({ links: 0, opening: false }));
const change = (step: number) =>
  useNavigations.setState(({ links }) => ({ links: links + step }));

const GIVE_UP_MS = 15_000;
let timer: ReturnType<typeof setTimeout>;
const stop = () => {
  clearTimeout(timer);
  useNavigations.setState({ opening: false });
};
// Пеш аз router.push, router.replace ва window.location. Бо саҳифаи нав худаш гум мешавад.
export function startProgress(path?: string) {
  if (path === window.location.pathname) return;
  clearTimeout(timer);
  timer = setTimeout(stop, GIVE_UP_MS);
  useNavigations.setState({ opening: true });
}

// Дар дохили ҳар SafeLink: аз пахш то пайдо шудани саҳифаи нав ё Skeleton-и он.
export function LinkPending() {
  const { pending } = useLinkStatus();
  useEffect(() => {
    if (!pending) return;
    change(1);
    return () => change(-1);
  }, [pending]);
  return null;
}

// Хати борик дар болои саҳифа, header ва равзанаҳо. Намуд ва ҳаракаташ дар globals.css (nav-progress).
export function NavProgress() {
  const busy = useNavigations((state) => state.links > 0 || state.opening);
  const pathname = usePathname();
  const [shown, setShown] = useState(false);
  useEffect(() => stop, [pathname]);
  // Гузариши тезтар аз 0,1 сония хатро нишон намедиҳад.
  useEffect(() => {
    if (!busy) return;
    const later = setTimeout(setShown, 100, true);
    return () => clearTimeout(later);
  }, [busy]);
  if (!busy && !shown) return null;
  return (
    <div
      data-nav-progress
      data-done={busy ? undefined : ""}
      aria-hidden="true"
      onTransitionEnd={(event) =>
        event.propertyName === "opacity" && setShown(false)
      }
      className="nav-progress pointer-events-none fixed inset-x-0 top-0 z-[100] h-[3px] origin-left"
    />
  );
}
