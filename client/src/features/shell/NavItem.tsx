"use client";

import { cn } from "cn";
import type { ReactNode } from "react";
import { useT } from "@/shared/i18n/LocaleProvider";
import type { NavIcon } from "./NavIcons";

// Намуди якхелаи ҳамаи бандҳои меню. compact: телефон, бе номи намоён, нохонда танҳо нуқта аст.
export const navItemClass = (active: boolean, compact = false) =>
  cn(
    "relative flex items-center transition-colors duration-150",
    compact
      ? "h-11 flex-1 justify-center rounded-full"
      : "h-14 w-full shrink-0 rounded-xl px-3 text-base hover:bg-surface",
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
          // flex: бе он span аз аксаш баландтар мешавад ва ҳалқа овал мебарояд.
          image && "flex rounded-full",
          image && active && "ring-2 ring-ink",
        )}
      >
        {image}
        {Icon && <Icon active={active} />}
        {unread > 0 && (
          <span
            aria-hidden="true"
            className={cn(
              "absolute rounded-full bg-badge",
              compact
                ? "-right-0.5 size-2"
                : "left-[11px] min-w-5.5 border-2 border-bg px-0.5 text-center text-[11px] leading-4.5 font-normal text-white",
              compact
                ? badge === "top"
                  ? "top-0"
                  : "bottom-0"
                : badge === "top"
                  ? "-top-[7px]"
                  : "top-[9px]",
            )}
          >
            {!compact && (unread > 99 ? "99+" : unread)}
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
