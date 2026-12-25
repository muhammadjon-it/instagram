"use client";

import { useMe } from "@/features/auth/session";
import { openCreate } from "@/features/posts/create/createStore";
import { openReelCreate } from "@/features/reels/create/reelStore";
import { openComposer } from "@/features/stories/composerStore";
import { useT } from "@/shared/i18n/LocaleProvider";
import { Menu, MenuContent, MenuItem, MenuTrigger } from "@/shared/ui/menu";
import { SafeLink } from "@/shared/ui/SafeLink";
import { createKinds, type CreateKind } from "./createKinds";
import {
  CreateIcon,
  LiveIcon,
  PostIcon,
  ReelsIcon,
  StoryIcon,
  type NavIcon,
} from "./NavIcons";
import { NavItemContent, navItemClass } from "./NavItem";

const icons: Record<CreateKind, NavIcon> = {
  post: PostIcon,
  story: StoryIcon,
  reel: ReelsIcon,
  live: LiveIcon,
};

export function CreateMenu({ compact }: { compact?: boolean }) {
  const t = useT();
  const { id } = useMe();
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
          if (kind !== "live")
            return (
              <MenuItem
                key={kind}
                onSelect={() => {
                  if (kind === "post") openCreate(id);
                  else if (kind === "story") openComposer();
                  else openReelCreate();
                }}
              >
                <Icon />
                {t.shell[kind]}
              </MenuItem>
            );
          return (
            <MenuItem key={kind} asChild>
              <SafeLink href={`/create/${kind}`}>
                <Icon />
                {t.shell[kind]}
              </SafeLink>
            </MenuItem>
          );
        })}
      </MenuContent>
    </Menu>
  );
}
