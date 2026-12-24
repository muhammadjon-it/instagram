"use client";

import { cn } from "cn";
import type { ReactNode } from "react";
import { useT } from "@/shared/i18n/LocaleProvider";
import type { NavIcon } from "./NavIcons";

// Намуди якхелаи ҳамаи бандҳои меню. compact: менюи поёни телефон, бе номи намоён.
export const navItemClass = (active: boolean, compact = false) =>
  cn(
    "relative flex items-center transition-colors duration-150",
    compact
      ? "h-12.5 flex-1 justify-center"
      : "h-14 w-full shrink-0 rounded-xl px-4 text-base hover:bg-surface",
    active && "font-bold",
  );

export function NavItemContent({
  icon: Icon,
  image,
  label,
  active = false,
  compact = false,
  unread = 0,
  badge = "top",
}: {
  icon?: NavIcon;
  image?: ReactNode;
  label: string;
  active?: boolean;
  compact?: boolean;
  unread?: number;
  badge?: "top" | "bottom";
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
        {Icon && <Icon active={active} />}
        {unread > 0 && (
          <span
            aria-hidden="true"
            className={cn(
              "absolute left-3 min-w-4.5 rounded-full bg-badge px-1 text-center text-[11px] leading-4.5 font-medium text-white",
              badge === "top" ? "-top-2" : "-bottom-1.5",
            )}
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
