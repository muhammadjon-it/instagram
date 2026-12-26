"use client";

import { cn } from "cn";
import { Plus, X } from "lucide-react";
import { useId, useState, type FormEvent } from "react";
import { z } from "zod";
import { FormError } from "@/features/auth/FormError";
import { useMe } from "@/features/auth/session";
import { MusicRow, type Music } from "@/features/posts/create/MusicPicker";
import { useT } from "@/shared/i18n/LocaleProvider";
import { Avatar } from "@/shared/ui/Avatar";
import { Button } from "@/shared/ui/button";
import { Field, FieldError } from "@/shared/ui/input";
import { Skeleton } from "@/shared/ui/skeleton";
import { submitOnCtrlEnter } from "@/shared/ui/submitOnEnter";
import { showToast } from "@/shared/ui/toast";
import { AvatarMenu } from "./AvatarMenu";
import { LoadError } from "./LoadError";
import { useProfile, useSaveProfile, type Profile } from "./useProfile";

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

const clean = (links: string[]) =>
  links.map((link) => link.trim()).filter(Boolean);

// Саҳифаи /accounts/edit. Акс фавран сабт мешавад, матнҳо бо тугма.
export function EditProfile() {
  const { username } = useMe();
  const { data: profile, error, isFetching, refetch } = useProfile(username);
  // Баъди сабт форма аз ҷавоби нави сервер сар мешавад: он пайвандҳоро пурра мекунад (https://).
  const [version, setVersion] = useState(0);
  if (!profile)
    return error ? (
      <LoadError error={error} pending={isFetching} onRetry={() => refetch()} />
    ) : (
      <EditProfileSkeleton />
    );
  return (
    <div className="flex flex-col gap-6">
      <AvatarRow profile={profile} />
      <Form
        key={version}
        profile={profile}
        onSaved={() => setVersion(version + 1)}
      />
    </div>
  );
}

function EditProfileSkeleton() {
  const t = useT();
  return (
    <div
      role="status"
      aria-label={t.profile.loading}
      className="flex flex-col gap-6"
    >
      <Skeleton className="h-22 rounded-[20px]" />
      <Skeleton className="h-15 rounded-xl" />
      <Skeleton className="h-27 rounded-xl" />
      <Skeleton className="h-15 rounded-xl" />
      <Skeleton className="h-11 rounded-xl" />
    </div>
  );
}

function Form({ profile, onSaved }: { profile: Profile; onSaved: () => void }) {
  const t = useT();
  const bioId = useId();
  const save = useSaveProfile(profile.id);
  const [name, setName] = useState(profile.displayName ?? "");
  const [bio, setBio] = useState(profile.bio ?? "");
  const [links, setLinks] = useState(
    profile.links.length ? profile.links : [""],
  );
  const song = profile.song ?? null;
  const [music, setMusic] = useState<Music | null>(song);
  const [checked, setChecked] = useState(false);
  const songChanged =
    music?.audio.id !== song?.audio.id || music?.startMs !== song?.startMs;

  const filled = clean(links);
  const changed =
    songChanged ||
    name.trim() !== (profile.displayName ?? "") ||
    bio.trim() !== (profile.bio ?? "") ||
    filled.join("\n") !== profile.links.join("\n");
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

  async function submit(event?: FormEvent) {
    event?.preventDefault();
    setChecked(true);
    if (save.isPending || !changed) return;
    if (filled.some((link) => !linkSchema.safeParse(link).success)) return;
    try {
      await save.mutateAsync({
        displayName: name,
        bio,
        links: filled,
        ...(songChanged && {
          song: music && { id: music.audio.id, startMs: music.startMs },
        }),
      });
    } catch {
      return; // хато дар поён, дар FormError ё назди майдон
    }
    showToast(t.profile.saved);
    onSaved();
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-6" noValidate>
      <fieldset className="flex flex-col gap-3">
        <legend className={title}>{t.profile.site}</legend>
        {links.map((link, index) => (
          <Field
            key={index}
            label={t.profile.link(index + 1)}
            type="url"
            inputMode="url"
            autoCapitalize="none"
            maxLength={300}
            className="rounded-xl"
            value={link}
            error={linkError(link)}
            onChange={(event) =>
              setLinks(links.with(index, event.target.value))
            }
            action={
              (links.length > 1 || link) && (
                <Button
                  size="icon"
                  variant="ghost"
                  aria-label={`${t.profile.removeLink} ${index + 1}`}
                  onClick={() =>
                    setLinks(
                      links.length > 1 ? links.toSpliced(index, 1) : [""],
                    )
                  }
                >
                  <X className="size-5" aria-hidden="true" />
                </Button>
              )
            }
          />
        ))}
        <FieldError id="links-error">{serverError("links")}</FieldError>
        {links.length < LINKS && (
          <Button
            variant="ghost"
            className="self-start px-2 text-link"
            onClick={() => setLinks([...links, ""])}
          >
            <Plus className="size-4" aria-hidden="true" />
            {t.profile.addLink}
          </Button>
        )}
      </fieldset>
      <div>
        <label htmlFor={bioId} className={cn(title, "block")}>
          {t.profile.bio}
        </label>
        <div className="relative">
          <textarea
            id={bioId}
            name="bio"
            rows={3}
            maxLength={BIO}
            value={bio}
            onKeyDown={submitOnCtrlEnter}
            onChange={(event) => setBio(event.target.value)}
            className="block w-full resize-none rounded-xl border border-line bg-bg px-4 pt-3 pb-7 text-base text-ink focus:border-primary focus:outline-1 focus:outline-offset-0 focus:outline-primary"
          />
          <span className="pointer-events-none absolute right-4 bottom-2 text-xs text-muted">
            {bio.length} / {BIO}
          </span>
        </div>
        <FieldError id={`${bioId}-error`}>{serverError("bio")}</FieldError>
      </div>
      <Field
        label={t.profile.name}
        name="displayName"
        autoComplete="name"
        maxLength={NAME}
        className="rounded-xl"
        value={name}
        error={serverError("displayName")}
        onChange={(event) => setName(event.target.value)}
      />
      <fieldset>
        <legend className={title}>{t.profileExtras.song}</legend>
        <p className="pb-2 text-sm text-muted">{t.profileExtras.songHint}</p>
        <MusicRow music={music} onChange={setMusic} />
      </fieldset>
      <FormError error={save.error} pending={save.isPending} onRetry={submit} />
      <Button
        type="submit"
        size="profile"
        disabled={!changed}
        pending={save.isPending}
      >
        {t.profile.save}
      </Button>
    </form>
  );
}
const title = "mb-3 text-base font-bold";

function AvatarRow({ profile }: { profile: Profile }) {
  const t = useT();
  return (
    <div className="flex items-center gap-4 rounded-[20px] bg-surface p-4">
      <Avatar
        name={profile.username}
        mediaId={profile.avatarMediaId}
        className="size-14 text-xl"
      />
      <div className="min-w-0 flex-1 text-sm">
        <p className="truncate text-base font-bold">{profile.username}</p>
        <p className="truncate text-muted">{profile.displayName}</p>
      </div>
      <AvatarMenu profile={profile}>
        {(pending) => <Button pending={pending}>{t.profile.newPhoto}</Button>}
      </AvatarMenu>
    </div>
  );
}
