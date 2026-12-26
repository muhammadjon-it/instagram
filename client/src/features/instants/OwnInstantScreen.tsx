"use client";

import { cn } from "cn";
import {
  ChevronDown,
  CirclePlus,
  Ellipsis,
  Menu as Lines,
  Trash2,
  UserRound,
  Users,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { AlertDialog, Popover } from "radix-ui";
import { useEffect, useRef, useState } from "react";
import { useMe } from "@/features/auth/session";
import { openChat } from "@/features/direct/api";
import { useFail } from "@/features/interactions/api";
import { Thumb } from "@/features/posts/Thumb";
import { MessagesIcon } from "@/features/shell/NavIcons";
import { chooseFile, openComposer } from "@/features/stories/composerStore";
import { toError } from "@/shared/api/client";
import { formatDate, formatDateTime } from "@/shared/i18n/dates";
import { useLocale, useT } from "@/shared/i18n/LocaleProvider";
import { Avatar } from "@/shared/ui/Avatar";
import { Menu, MenuContent, MenuItem, MenuTrigger } from "@/shared/ui/menu";
import { showToast } from "@/shared/ui/toast";
import {
  useDeleteInstant,
  useStatuses,
  type OwnInstant,
  type Recipient,
} from "./api";
import {
  CloseButton,
  IconButton,
  PHOTO,
  Screen,
  ScreenHeader,
  SQUIRCLE,
} from "./Screen";

// Як акси худ: реаксияҳо, кӣ дид, меню бо ҳазф ва лентаи аксҳои дигар (013-AC21).
export function OwnInstantScreen({
  rows,
  id,
  onChange,
  onClose,
}: {
  rows: OwnInstant[];
  id: string;
  onChange: (id: string) => void;
  onClose: () => void;
}) {
  const t = useT();
  const { locale } = useLocale();
  const { timeZone } = useMe();
  const strip = useRef<HTMLUListElement>(null);
  const index = rows.findIndex((row) => row.id === id);
  const item = rows[index];
  useEffect(() => {
    strip.current
      ?.querySelector("[aria-current]")
      ?.scrollIntoView({ inline: "center", block: "nearest" });
  }, [id]);
  if (!item) return null;
  const date = new Date(item.createdAt);
  const full = formatDateTime(date, locale, timeZone);
  return (
    <Screen title={full} onClose={onClose}>
      <ScreenHeader
        title={
          <>
            <span className="block truncate">
              {formatDate(date, locale, timeZone)}
            </span>
            <span className="block text-xs font-normal text-white/70">
              {full.split(", ").at(-1)}
            </span>
          </>
        }
        end={
          <>
            {!item.collage && <Seen key={id} item={item} />}
            <Actions
              key={`menu-${id}`}
              item={item}
              onClose={onClose}
              onGone={() => {
                const next = rows[index + 1] ?? rows[index - 1];
                if (next) onChange(next.id);
                else onClose();
              }}
            />
          </>
        }
      >
        <CloseButton />
      </ScreenHeader>
      <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-4">
        <div className={cn(PHOTO, "mx-auto max-w-[42dvh]")}>
          <img
            src={item.media.url}
            alt={item.caption ?? full}
            className="absolute inset-0 size-full object-cover"
          />
          {item.caption && (
            <p className="absolute inset-x-6 top-1/2 -translate-y-1/2 rounded-2xl bg-black/50 px-4 py-3 text-center text-base font-semibold break-words">
              {item.caption}
            </p>
          )}
        </div>
        {!item.collage && <Reactions id={id} />}
      </div>
      <ul
        ref={strip}
        className="flex shrink-0 gap-2 overflow-x-auto px-4 pt-2 pb-5 [scrollbar-width:none]"
      >
        {rows.map((row) => (
          <li key={row.id} className="shrink-0">
            <button
              type="button"
              aria-label={formatDateTime(
                new Date(row.createdAt),
                locale,
                timeZone,
              )}
              aria-current={row.id === id || undefined}
              onClick={() => onChange(row.id)}
              className={cn(
                "block size-13 border-2",
                SQUIRCLE,
                row.id === id
                  ? "border-white"
                  : "border-transparent opacity-60",
              )}
            >
              <Thumb media={row.media} className="size-full" />
            </button>
          </li>
        ))}
      </ul>
    </Screen>
  );
}

function Reactions({ id }: { id: string }) {
  const t = useT();
  const router = useRouter();
  const fail = useFail();
  const { data } = useStatuses(id);
  const rows = data?.recipients.filter((row) => row.reaction);
  if (!rows) return null;
  return (
    <section aria-label={t.instants.reactions} className="pt-5">
      <h2 className="pb-2 text-base font-bold">{t.instants.reactions}</h2>
      {rows.length ? (
        <ul>
          {rows.map(({ account, reaction }) => (
            <li key={account.id} className="flex min-h-17 items-center gap-3">
              <span className="relative">
                <Avatar
                  name={account.username}
                  mediaId={account.avatarMediaId}
                  className="size-13 text-xl"
                />
                <span className="absolute -right-1 -bottom-1 rounded-full bg-black p-0.5 text-sm leading-none">
                  {reaction}
                </span>
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate font-semibold">
                  {account.displayName || account.username}
                </span>
                <span className="block truncate text-white/70">
                  {account.username}
                </span>
              </span>
              <Menu>
                <MenuTrigger asChild>
                  <IconButton aria-label={t.instants.more(account.username)}>
                    <Ellipsis className="size-5" aria-hidden="true" />
                  </IconButton>
                </MenuTrigger>
                <MenuContent align="end" data-theme="dark" className="text-ink">
                  <MenuItem
                    onSelect={() => router.push(`/${account.username}`)}
                  >
                    <UserRound className="size-5" aria-hidden="true" />
                    {t.instants.profile}
                  </MenuItem>
                </MenuContent>
              </Menu>
              <IconButton
                aria-label={t.instants.write(account.username)}
                onClick={() =>
                  openChat(account.id)
                    .then((chat) => router.push(`/direct/t/${chat.id}`))
                    .catch(fail)
                }
              >
                <MessagesIcon />
              </IconButton>
            </li>
          ))}
        </ul>
      ) : (
        <p className="py-3 text-white/70">{t.instants.noReactions}</p>
      )}
    </section>
  );
}

// Кӣ гирифт ва ҳолаташ: фиристода, кушода ё нест шуд.
function Seen({ item }: { item: OwnInstant }) {
  const t = useT();
  const { data } = useStatuses(item.id);
  return (
    <Popover.Root>
      <Popover.Trigger asChild>
        <button
          type="button"
          aria-label={t.instants.seen(item.openedBy, item.sentTo)}
          className="flex h-9 items-center gap-1 rounded-full bg-primary px-3"
        >
          <Users className="size-4" aria-hidden="true" />
          <ChevronDown className="size-4" aria-hidden="true" />
        </button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          align="end"
          sideOffset={8}
          collisionPadding={12}
          data-theme="dark"
          aria-label={t.instants.audience}
          className="z-50 max-h-[50dvh] w-72 overflow-y-auto rounded-3xl border border-line bg-popover p-4 text-sm text-ink shadow-2xl outline-none"
        >
          <p className="pb-3 font-semibold">
            {t.instants.seen(item.openedBy, item.sentTo)}
          </p>
          <ul className="flex flex-col gap-3">
            {data?.recipients.map((row) => (
              <Status key={row.account.id} row={row} />
            ))}
          </ul>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
function Status({ row: { account, status, screenshot } }: { row: Recipient }) {
  const t = useT();
  return (
    <li className="flex items-center gap-3">
      <Avatar
        name={account.username}
        mediaId={account.avatarMediaId}
        className="size-8 text-xs"
      />
      <span className="min-w-0 flex-1 truncate">{account.username}</span>
      <span className="shrink-0 text-right text-xs text-muted">
        {t.instants.statuses[status]}
        {screenshot && (
          <span className="block text-danger-ink">{t.instants.screenshot}</span>
        )}
      </span>
    </li>
  );
}

function Actions({
  item,
  onClose,
  onGone,
}: {
  item: OwnInstant;
  onClose: () => void;
  onGone: () => void;
}) {
  const t = useT();
  const fail = useFail();
  const remove = useDeleteInstant();
  const [asking, setAsking] = useState(false);

  // Ҳамон акс ба Create Story меравад: матн, элементҳо ва аудитория он ҷо интихоб мешаванд.
  async function toStory() {
    try {
      const response = await fetch(item.media.url);
      if (!response.ok) throw toError(response.status);
      const blob = await response.blob();
      onClose();
      openComposer();
      await chooseFile(new File([blob], "instant.jpg", { type: blob.type }));
    } catch (error) {
      fail("status" in (error as object) ? (error as never) : toError(0));
    }
  }
  return (
    <>
      <Menu>
        <MenuTrigger asChild>
          <IconButton aria-label={t.instants.menu}>
            <Lines className="size-6" aria-hidden="true" />
          </IconButton>
        </MenuTrigger>
        <MenuContent align="end" data-theme="dark" className="text-ink">
          <MenuItem onSelect={toStory}>
            <CirclePlus className="size-5" aria-hidden="true" />
            {t.instants.toStory}
          </MenuItem>
          <MenuItem
            className="text-danger-ink"
            onSelect={() => setAsking(true)}
          >
            <Trash2 className="size-5" aria-hidden="true" />
            {t.instants.delete}
          </MenuItem>
        </MenuContent>
      </Menu>
      <AlertDialog.Root open={asking} onOpenChange={setAsking}>
        <AlertDialog.Portal>
          <AlertDialog.Overlay className="fixed inset-0 z-50 bg-black/50" />
          <AlertDialog.Content
            data-theme="dark"
            aria-describedby={undefined}
            className="fixed top-1/2 left-1/2 z-50 w-68 -translate-1/2 divide-y divide-white/20 overflow-hidden rounded-[28px] border border-white/15 bg-[#26282c]/90 text-center text-base text-white shadow-2xl backdrop-blur-xl transition-[opacity,scale] duration-200 outline-none motion-reduce:transition-none starting:scale-105 starting:opacity-0"
          >
            <AlertDialog.Title className="px-8 py-7 font-bold">
              {t.instants.deleteTitle}
            </AlertDialog.Title>
            <button
              type="button"
              disabled={remove.isPending}
              aria-busy={remove.isPending}
              onClick={() =>
                remove.mutate(item.id, {
                  onSuccess() {
                    showToast(t.instants.deleted);
                    onGone();
                  },
                })
              }
              className="block h-12 w-full font-bold text-[#ff5c77] -outline-offset-4 hover:bg-white/10 disabled:opacity-50"
            >
              {t.instants.delete}
            </button>
            <AlertDialog.Cancel className="block h-12 w-full -outline-offset-4 hover:bg-white/10">
              {t.instants.cancel}
            </AlertDialog.Cancel>
          </AlertDialog.Content>
        </AlertDialog.Portal>
      </AlertDialog.Root>
    </>
  );
}
