"use client";

import { useRef } from "react";
import { useT } from "@/shared/i18n/LocaleProvider";
import { Menu, MenuContent, MenuItem, MenuTrigger } from "@/shared/ui/menu";
import { showToast } from "@/shared/ui/toast";
import { AVATAR_TYPES, useAvatar, type Profile } from "./useProfile";

// Акси нав ё нест кардани акс. children тугмаест, ки менюро мекушояд.
export function AvatarMenu({
  profile,
  children,
}: {
  profile: Profile;
  children: (pending: boolean) => React.ReactNode;
}) {
  const t = useT();
  const file = useRef<HTMLInputElement>(null);
  const avatar = useAvatar(profile.id);
  const change = (value: File | null) =>
    avatar.mutate(value, { onSuccess: () => showToast(t.profile.photoSaved) });
  return (
    <>
      <Menu>
        <MenuTrigger asChild disabled={avatar.isPending}>
          {children(avatar.isPending)}
        </MenuTrigger>
        <MenuContent>
          <MenuItem onSelect={() => file.current?.click()}>
            {t.profile.newPhoto}
          </MenuItem>
          {profile.avatarMediaId && (
            <MenuItem className="text-danger-ink" onSelect={() => change(null)}>
              {t.profile.removePhoto}
            </MenuItem>
          )}
        </MenuContent>
      </Menu>
      <input
        ref={file}
        type="file"
        hidden
        accept={AVATAR_TYPES.join(",")}
        aria-label={t.profile.newPhoto}
        onChange={(event) => {
          const [picked] = event.target.files ?? [];
          event.target.value = "";
          if (picked) change(picked);
        }}
      />
    </>
  );
}
