"use client";

import { cn } from "cn";
import {
  Archive,
  Bell,
  BellOff,
  Ellipsis,
  Pin,
  PinOff,
  Trash2,
} from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { useMe } from "@/features/auth/session";
import { ConfirmDialog, SMALL_DIALOG } from "@/features/profile/ConfirmDialog";
import { Toggle } from "@/features/profile/Toggle";
import { formatDateTime } from "@/shared/i18n/dates";
import { useLocale, useT } from "@/shared/i18n/LocaleProvider";
import { Dialog, DialogContent } from "@/shared/ui/dialog";
import { Menu, MenuContent, MenuItem, MenuTrigger } from "@/shared/ui/menu";
import { showToast } from "@/shared/ui/toast";
import {
  useConfigure,
  useDeleteChat,
  type Chat,
  type ChatTheme,
  type Mute,
} from "./api";
import { useChatName } from "./people";
import { VanishToggle, WallpaperField } from "./ChatLook";

const MUTES: Mute[] = ["15m", "1h", "8h", "24h", "forever"];
const THEMES = ["APP", "LIGHT", "DARK"] as const;

// «То 26 декабр, 15:00» ё танҳо «хомӯш», агар то бекор кардан бошад (013-AC2).
export function useMutedText() {
  const t = useT();
  const { locale } = useLocale();
  const { timeZone } = useMe();
  return (until: string) =>
    until.startsWith("9999")
      ? t.chatExtras.muted
      : t.chatExtras.mutedUntil(
          formatDateTime(new Date(until), locale, timeZone),
        );
}

function MuteDialog({ chat, onClose }: { chat: Chat; onClose: () => void }) {
  const t = useT();
  const configure = useConfigure(chat.id);
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent title={t.chatExtras.muteTitle} className={SMALL_DIALOG}>
        <p className="px-6 pt-4 text-center text-sm text-muted">
          {t.chatExtras.muteHint}
        </p>
        <div className="flex flex-col p-3">
          {MUTES.map((mute) => (
            <button
              key={mute}
              type="button"
              disabled={configure.isPending}
              onClick={() => configure.mutate({ mute }, { onSuccess: onClose })}
              className="min-h-12 rounded-xl px-4 text-left text-sm hover:bg-surface disabled:opacity-50"
            >
              {t.chatExtras.mutes[mute]}
            </button>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}

function useArchive(chat: Chat) {
  const t = useT();
  const configure = useConfigure(chat.id);
  return {
    pending: configure.isPending,
    run: () =>
      configure.mutate(
        { archived: !chat.archived },
        {
          onSuccess: () =>
            showToast(
              chat.archived ? t.chatExtras.unarchived : t.chatExtras.archived,
            ),
        },
      ),
  };
}

// «•••» дар сатри рӯйхат (R-103, R-104). Дар дархостҳо танҳо нест кардан ҳаст.
export function ChatOptions({ chat }: { chat: Chat }) {
  const t = useT();
  const name = useChatName()(chat);
  const configure = useConfigure(chat.id);
  const archive = useArchive(chat);
  const [muting, setMuting] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const router = useRouter();
  const active = usePathname() === `/direct/t/${chat.id}`;
  const remove = useDeleteChat(chat.id, () => {
    setDeleting(false);
    if (active) router.replace("/direct");
  });
  const inChats = chat.folder === "CHATS";
  const icon = "size-5";
  return (
    <>
      <Menu modal={false}>
        <MenuTrigger asChild>
          <button
            type="button"
            aria-label={t.chatExtras.options(name)}
            className="flex size-9 items-center justify-center rounded-full border border-line bg-popover text-muted shadow hover:text-ink pointer-coarse:size-11"
          >
            <Ellipsis className="size-5" aria-hidden="true" />
          </button>
        </MenuTrigger>
        <MenuContent align="end">
          {inChats && !chat.archived && (
            <MenuItem
              onSelect={() => configure.mutate({ pinned: !chat.pinned })}
            >
              {chat.pinned ? (
                <PinOff className={icon} aria-hidden="true" />
              ) : (
                <Pin className={icon} aria-hidden="true" />
              )}
              {chat.pinned ? t.chatExtras.unpin : t.chatExtras.pin}
            </MenuItem>
          )}
          {inChats && (
            <>
              <MenuItem
                onSelect={() =>
                  chat.mutedUntil
                    ? configure.mutate({ mute: null })
                    : setMuting(true)
                }
              >
                {chat.mutedUntil ? (
                  <Bell className={icon} aria-hidden="true" />
                ) : (
                  <BellOff className={icon} aria-hidden="true" />
                )}
                {chat.mutedUntil ? t.chatExtras.unmute : t.chatExtras.mute}
              </MenuItem>
              <MenuItem onSelect={archive.run}>
                <Archive className={icon} aria-hidden="true" />
                {chat.archived ? t.chatExtras.unarchive : t.chatExtras.archive}
              </MenuItem>
            </>
          )}
          <MenuItem
            className="text-danger-ink"
            onSelect={() => setDeleting(true)}
          >
            <Trash2 className={icon} aria-hidden="true" />
            {t.direct.info.delete}
          </MenuItem>
        </MenuContent>
      </Menu>
      {muting && <MuteDialog chat={chat} onClose={() => setMuting(false)} />}
      {deleting && (
        <ConfirmDialog
          title={t.direct.info.deleteTitle}
          text={t.direct.info.deleteHint}
          action={t.direct.info.delete}
          danger
          pending={remove.isPending}
          onClose={() => setDeleting(false)}
          onConfirm={() => remove.mutate()}
        />
      )}
    </>
  );
}

// Ҳамон амалҳо дар «Тафсилот», бо мавзӯи чат (R-116).
export function ChatSettings({ chat }: { chat: Chat }) {
  const t = useT();
  const mutedText = useMutedText();
  const configure = useConfigure(chat.id);
  const archive = useArchive(chat);
  const [muting, setMuting] = useState(false);
  const theme = chat.theme ?? "APP";
  const busy = configure.isPending || archive.pending;
  return (
    <section className="border-b border-line px-6 py-3 text-sm">
      {chat.folder === "CHATS" && (
        <>
          {!chat.archived && (
            <Toggle
              label={t.chatExtras.pin}
              checked={chat.pinned}
              disabled={busy}
              onChange={(pinned) => configure.mutate({ pinned })}
            />
          )}
          <Toggle
            label={t.chatExtras.mute}
            checked={Boolean(chat.mutedUntil)}
            disabled={busy}
            onChange={(on) =>
              on ? setMuting(true) : configure.mutate({ mute: null })
            }
          />
          {chat.mutedUntil && (
            <p className="pb-2 text-xs text-muted">
              {mutedText(chat.mutedUntil)}
            </p>
          )}
          <Toggle
            label={t.chatExtras.archiveTitle}
            checked={chat.archived}
            disabled={busy}
            onChange={archive.run}
          />
        </>
      )}
      <fieldset className="pt-2" disabled={busy}>
        <legend className="font-semibold">{t.chatExtras.theme}</legend>
        <p className="pb-2 text-xs text-muted">{t.chatExtras.themeHint}</p>
        <div className="flex gap-2">
          {THEMES.map((value) => (
            <label
              key={value}
              className={cn(
                "flex min-h-11 flex-1 cursor-pointer items-center justify-center rounded-xl border px-2 text-center text-xs font-semibold has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-primary",
                theme === value ? "border-ink bg-secondary" : "border-line",
              )}
            >
              <input
                type="radio"
                name="chat-theme"
                className="sr-only"
                checked={theme === value}
                onChange={() =>
                  configure.mutate({
                    theme: value === "APP" ? null : (value as ChatTheme),
                  })
                }
              />
              {t.chatExtras.themes[value]}
            </label>
          ))}
        </div>
      </fieldset>
      <WallpaperField chat={chat} />
      {(chat.canVanish || chat.vanishing) && <VanishToggle chat={chat} />}
      {muting && <MuteDialog chat={chat} onClose={() => setMuting(false)} />}
    </section>
  );
}
