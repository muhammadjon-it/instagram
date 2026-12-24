"use client";

import { Plus, X } from "lucide-react";
import { useId, useRef, useState, type FormEvent } from "react";
import { z } from "zod";
import { FormError } from "@/features/auth/FormError";
import { useT } from "@/shared/i18n/LocaleProvider";
import { Avatar } from "@/shared/ui/Avatar";
import { Button } from "@/shared/ui/button";
import { Dialog, DialogContent } from "@/shared/ui/dialog";
import { Field, FieldError } from "@/shared/ui/input";
import { submitOnCtrlEnter } from "@/shared/ui/submitOnEnter";
import { Menu, MenuContent, MenuItem, MenuTrigger } from "@/shared/ui/menu";
import { showToast } from "@/shared/ui/toast";
import {
  AVATAR_TYPES,
  useAvatar,
  useSaveProfile,
  type Profile,
} from "./useProfile";

const NAME = 64;
const BIO = 150;
const LINKS = 5;

// Сервер ҳаминро дубора месанҷад (services/profile.js).
const linkSchema = z.string().refine((value) => {
  const url = URL.parse(
    /^[a-z][a-z\d+.-]*:(?!\d)/i.test(value) ? value : `https://${value}`,
  );
  return (
    url !== null &&
    /^https?:$/.test(url.protocol) &&
    /[^.]\.[^.]/.test(url.hostname) &&
    !url.username &&
    !url.password
  );
});

export function EditProfileDialog({
  profile,
  onClose,
}: {
  profile: Profile;
  onClose: () => void;
}) {
  const t = useT();
  const bioId = useId();
  const save = useSaveProfile(profile.id);
  const [name, setName] = useState(profile.displayName ?? "");
  const [bio, setBio] = useState(profile.bio ?? "");
  const [links, setLinks] = useState(profile.links);
  const [checked, setChecked] = useState(false);

  const filled = links.map((link) => link.trim()).filter(Boolean);
  const linkError = (link: string) =>
    checked && link.trim() && !linkSchema.safeParse(link.trim()).success
      ? t.profile.invalidLink
      : undefined;
  const serverError = (field: string) => {
    const code = save.error?.fieldErrors?.[field]?.code;
    if (!code) return undefined;
    if (code === "TOO_LONG") return t.profile.tooLong;
    return field === "links" ? t.profile.invalidLink : t.profile.invalidText;
  };

  function submit(event?: FormEvent) {
    event?.preventDefault();
    setChecked(true);
    if (save.isPending) return;
    if (filled.some((link) => !linkSchema.safeParse(link).success)) return;
    save.mutate(
      { displayName: name, bio, links: filled },
      {
        onSuccess() {
          showToast(t.profile.saved);
          onClose();
        },
      },
    );
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent title={t.profile.edit} className="md:w-[520px]">
        <form onSubmit={submit} className="flex flex-col gap-4 p-5" noValidate>
          <AvatarRow profile={profile} />
          <Field
            label={t.profile.name}
            name="displayName"
            autoComplete="name"
            maxLength={NAME}
            value={name}
            error={serverError("displayName")}
            onChange={(event) => setName(event.target.value)}
          />
          <div>
            <div className="relative">
              <textarea
                id={bioId}
                name="bio"
                rows={4}
                maxLength={BIO}
                value={bio}
                onKeyDown={submitOnCtrlEnter}
                onChange={(event) => setBio(event.target.value)}
                className="block w-full resize-none rounded-field border border-line bg-bg px-4 pt-7 pb-6 text-base text-ink focus:border-primary focus:outline-1 focus:outline-offset-0 focus:outline-primary"
              />
              <label
                htmlFor={bioId}
                className="absolute top-2 left-4 text-xs text-muted"
              >
                {t.profile.bio}
              </label>
              <span className="absolute right-4 bottom-2 text-xs text-muted">
                {bio.length} / {BIO}
              </span>
            </div>
            <FieldError id={`${bioId}-error`}>{serverError("bio")}</FieldError>
          </div>
          <fieldset className="flex flex-col gap-3">
            <legend className="mb-2 text-sm font-semibold">
              {t.profile.links}
            </legend>
            {links.map((link, index) => (
              <Field
                key={index}
                label={t.profile.link(index + 1)}
                type="url"
                inputMode="url"
                autoCapitalize="none"
                maxLength={300}
                value={link}
                error={linkError(link)}
                onChange={(event) =>
                  setLinks(links.with(index, event.target.value))
                }
                action={
                  <Button
                    size="icon"
                    variant="ghost"
                    aria-label={`${t.profile.removeLink} ${index + 1}`}
                    onClick={() => setLinks(links.toSpliced(index, 1))}
                  >
                    <X className="size-5" aria-hidden="true" />
                  </Button>
                }
              />
            ))}
            <FieldError id="links-error">{serverError("links")}</FieldError>
            {links.length < LINKS && (
              <Button
                size="profile"
                variant="outline"
                onClick={() => setLinks([...links, ""])}
              >
                <Plus className="size-4" aria-hidden="true" />
                {t.profile.addLink}
              </Button>
            )}
          </fieldset>
          <FormError
            error={save.error}
            pending={save.isPending}
            onRetry={submit}
          />
          <Button type="submit" size="profile" pending={save.isPending}>
            {t.profile.save}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function AvatarRow({ profile }: { profile: Profile }) {
  const t = useT();
  return (
    <div className="flex items-center gap-4 rounded-2xl bg-surface p-4">
      <Avatar
        name={profile.username}
        mediaId={profile.avatarMediaId}
        className="size-14 text-xl"
      />
      <div className="min-w-0 flex-1 text-sm">
        <p className="truncate font-semibold">{profile.username}</p>
        <p className="truncate text-muted">{profile.displayName}</p>
      </div>
      <AvatarMenu profile={profile}>
        {(pending) => (
          <Button pending={pending}>{t.profile.changePhoto}</Button>
        )}
      </AvatarMenu>
    </div>
  );
}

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
