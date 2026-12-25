"use client";

import { cn } from "cn";
import { create } from "zustand";

type Toast = { id: number; text: string; kind: "success" | "error" };

const useToasts = create<{ toasts: Toast[] }>(() => ({ toasts: [] }));
let nextId = 0;

// showToast(t.profile.saved) ё showToast(errorText(t, error), "error")
export function showToast(text: string, kind: Toast["kind"] = "success") {
  const id = nextId++;
  useToasts.setState(({ toasts }) => ({
    toasts: [...toasts, { id, text, kind }],
  }));
  setTimeout(
    () =>
      useToasts.setState(({ toasts }) => ({
        toasts: toasts.filter((toast) => toast.id !== id),
      })),
    5000,
  );
}

export function Toaster() {
  const toasts = useToasts((state) => state.toasts);
  return (
    <div
      role="status"
      // Бе ин Radix ҳангоми кушода будани равзана онро аз экранхон пинҳон мекунад.
      aria-live="polite"
      className="pointer-events-none fixed inset-x-4 bottom-20 z-[60] flex flex-col items-center gap-2"
    >
      {toasts.map(({ id, text, kind }) => (
        <p
          key={id}
          className={cn(
            "rounded-xl px-4 py-3 text-sm font-medium shadow-lg",
            kind === "error" ? "bg-[#c7253a] text-white" : "bg-ink text-bg",
          )}
        >
          {text}
        </p>
      ))}
    </div>
  );
}
