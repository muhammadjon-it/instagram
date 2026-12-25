"use client";

import { ChevronDown } from "lucide-react";
import { useState } from "react";
import { useT } from "@/shared/i18n/LocaleProvider";
import { Button } from "@/shared/ui/button";
import { Menu, MenuContent, MenuItem, MenuTrigger } from "@/shared/ui/menu";
import { ConfirmDialog } from "./ConfirmDialog";
import { MuteDialog } from "./MuteDialog";
import {
  useFollow,
  useRestrict,
  type Person,
  type Profile,
} from "./useProfile";

// Тугмаи рӯйхатҳо: Follow, Requested, Following. Пахши Requested дархостро бозпас мегирад.
export function FollowButton({ person }: { person: Person }) {
  const t = useT();
  const follow = useFollow();
  const { followStatus: status } = person;
  return (
    <Button
      variant={status ? "secondary" : "primary"}
      pending={follow.isPending}
      onClick={() => follow.mutate({ id: person.id, follow: !status })}
    >
      {status === "ACCEPTED"
        ? t.profile.followed
        : status === "PENDING"
          ? t.profile.requested
          : t.profile.follow}
    </Button>
  );
}

// Тугмаи калони профил. Following менюи Mute, Restrict ва Unfollow-ро мекушояд, мисли Instagram.
export function ProfileFollowButton({ profile }: { profile: Profile }) {
  const t = useT();
  const follow = useFollow();
  const restrict = useRestrict();
  const [dialog, setDialog] = useState<"unfollow" | "mute" | null>(null);
  const { id, username, followStatus: status, restriction } = profile;
  const unfollow = () =>
    follow.mutate({ id, follow: false }, { onSettled: () => setDialog(null) });
  if (status !== "ACCEPTED")
    return (
      <Button
        size="profile"
        className="min-w-0 flex-1 px-2"
        variant={status ? "secondary" : "primary"}
        pending={follow.isPending}
        onClick={() => follow.mutate({ id, follow: !status })}
      >
        <span className="truncate">
          {status
            ? t.profile.requested
            : profile.followsMe
              ? t.profile.followBack
              : t.profile.follow}
        </span>
      </Button>
    );
  return (
    <>
      <Menu>
        <MenuTrigger asChild>
          <Button
            size="profile"
            variant="secondary"
            className="min-w-0 flex-1"
            pending={follow.isPending || restrict.isPending}
          >
            {t.profile.followed}
            <ChevronDown className="size-4" aria-hidden="true" />
          </Button>
        </MenuTrigger>
        <MenuContent>
          <MenuItem onSelect={() => setDialog("mute")}>
            {t.profile.mute}
          </MenuItem>
          <MenuItem
            onSelect={() =>
              restrict.mutate({ id, restricted: !restriction.restricted })
            }
          >
            {restriction.restricted ? t.profile.unrestrict : t.profile.restrict}
          </MenuItem>
          <MenuItem
            onSelect={() =>
              // Профили пӯшида баъди ин баста мешавад, пас аввал мепурсем.
              profile.visibility === "PRIVATE"
                ? setDialog("unfollow")
                : unfollow()
            }
          >
            {t.profile.unfollow}
          </MenuItem>
        </MenuContent>
      </Menu>
      {dialog === "unfollow" && (
        <ConfirmDialog
          title={t.profile.unfollowTitle(username)}
          text={t.profile.unfollowPrivate}
          action={t.profile.unfollow}
          danger
          pending={follow.isPending}
          onConfirm={unfollow}
          onClose={() => setDialog(null)}
        />
      )}
      {dialog === "mute" && (
        <MuteDialog profile={profile} onClose={() => setDialog(null)} />
      )}
    </>
  );
}
