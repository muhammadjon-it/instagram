"use client";

import { cn } from "cn";
import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { useT } from "@/shared/i18n/LocaleProvider";

// Намуди якхелаи ҳамаи бандҳои меню. compact: менюи поёни телефон, бе номи намоён.
export const navItemClass = (active: boolean, compact = false) =>
  cn(
    "relative flex items-center transition-colors duration-150",
    compact
      ? "h-12.5 flex-1 justify-center"
      : "h-14 w-full rounded-xl px-4 text-base hover:bg-surface",
    active && "font-bold",
  );

export function NavItemContent({
  icon: Icon,
  image,
  label,
  active = false,
  compact = false,
  unread = 0,
}: {
  icon?: LucideIcon;
  image?: ReactNode;
  label: string;
  active?: boolean;
  compact?: boolean;
  unread?: number;
}) {
  const t = useT();
  return (
    <>
      <span
        className={cn(
          "relative",
          image &&
            active &&
            "rounded-full ring-2 ring-ink ring-offset-2 ring-offset-bg",
        )}
      >
        {image}
        {Icon && (
          <Icon
            className={cn("size-6", active && "fill-ink")}
            strokeWidth={active ? 2.8 : 1.8}
            aria-hidden="true"
          />
        )}
        {unread > 0 && (
          <span
            aria-hidden="true"
            className="absolute -top-2 left-3 min-w-4.5 rounded-full border-2 border-bg bg-badge px-1 text-center text-[11px] leading-3.5 font-bold text-white"
          >
            {unread > 99 ? "99+" : unread}
          </span>
        )}
      </span>
      <span
        className={
          compact
            ? "sr-only"
            : "ml-4 whitespace-nowrap opacity-0 transition-opacity duration-150 group-hover/nav:opacity-100 group-has-focus-visible/nav:opacity-100"
        }
      >
        {label}
      </span>
      {unread > 0 && <span className="sr-only">{t.shell.unread(unread)}</span>}
    </>
  );
}
