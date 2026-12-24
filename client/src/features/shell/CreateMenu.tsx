"use client";

import {
  CircleFadingPlus,
  Clapperboard,
  Grid3x3,
  Radio,
  type LucideIcon,
} from "lucide-react";
import { useT } from "@/shared/i18n/LocaleProvider";
import { Menu, MenuContent, MenuItem, MenuTrigger } from "@/shared/ui/menu";
import { SafeLink } from "@/shared/ui/SafeLink";
import { createKinds, type CreateKind } from "./createKinds";
import { CreateIcon } from "./NavIcons";
import { NavItemContent, navItemClass } from "./NavItem";

const icons: Record<CreateKind, LucideIcon> = {
  post: Grid3x3,
  story: CircleFadingPlus,
  reel: Clapperboard,
  live: Radio,
};

export function CreateMenu({ compact }: { compact?: boolean }) {
  const t = useT();
  return (
    <Menu modal={false}>
      <MenuTrigger className={navItemClass(false, compact)}>
        <NavItemContent
          icon={CreateIcon}
          label={t.shell.create}
          compact={compact}
        />
      </MenuTrigger>
      <MenuContent
        side="top"
        align={compact ? "center" : "start"}
        className="w-50"
      >
        {createKinds.map((kind) => {
          const Icon = icons[kind];
          return (
            <MenuItem key={kind} asChild>
              <SafeLink href={`/create/${kind}`}>
                <Icon className="size-5" aria-hidden="true" />
                {t.shell[kind]}
              </SafeLink>
            </MenuItem>
          );
        })}
      </MenuContent>
    </Menu>
  );
}
