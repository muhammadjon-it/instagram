"use client";

import { usePathname } from "next/navigation";
import type { ComponentProps } from "react";
import { onExploreClick, onHomeClick } from "@/features/posts/feedStore";
import { SafeLink } from "@/shared/ui/SafeLink";
import { NavItemContent, navItemClass } from "./NavItem";

type NavLinkProps = Omit<ComponentProps<typeof NavItemContent>, "active"> & {
  href: string;
};

export function NavLink({ href, ...content }: NavLinkProps) {
  const pathname = usePathname();
  const active =
    href === "/"
      ? pathname === "/"
      : pathname === href || pathname.startsWith(`${href}/`);
  return (
    <SafeLink
      href={href}
      onClick={
        href === "/"
          ? onHomeClick
          : href === "/explore"
            ? onExploreClick
            : undefined
      }
      aria-current={active ? "page" : undefined}
      className={navItemClass(active, content.compact)}
    >
      <NavItemContent {...content} active={active} />
    </SafeLink>
  );
}
