"use client";

import { useLinkStatus } from "next/link";
import { useEffect } from "react";
import { create } from "zustand";

// Чанд гузариш ҳоло дар роҳ аст.
const useNavigations = create(() => ({ count: 0 }));
const change = (step: number) =>
  useNavigations.setState(({ count }) => ({ count: count + step }));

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

// Хати борик дар болои саҳифа. Гузариши тезтар аз 0,1 сония онро нишон намедиҳад (globals.css).
export function NavProgress() {
  const busy = useNavigations((state) => state.count > 0);
  if (!busy) return null;
  return (
    <div
      data-nav-progress
      aria-hidden="true"
      className="nav-progress pointer-events-none fixed inset-x-0 top-0 z-[100] h-[3px] origin-left bg-primary"
    />
  );
}
