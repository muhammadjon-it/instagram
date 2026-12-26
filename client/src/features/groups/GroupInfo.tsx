"use client";

import { Camera, UserPlus } from "lucide-react";
import { useRef, useState } from "react";
import { useMe } from "@/features/auth/session";
import type { Chat, Group, Member } from "@/features/direct/api";
import {
  ChatAvatar,
  PersonAvatar,
  useChatName,
  usePersonName,
} from "@/features/direct/people";
import { ConfirmDialog } from "@/features/profile/ConfirmDialog";
import { AVATAR_TYPES, uploadAvatar } from "@/features/profile/useProfile";
import { api } from "@/shared/api/client";
import { useT } from "@/shared/i18n/LocaleProvider";
import { Button } from "@/shared/ui/button";
import { SafeLink } from "@/shared/ui/SafeLink";
import { MAX_MEMBERS, MAX_TITLE, useGroupAction } from "./api";
import { PeoplePicker } from "./PeoplePicker";

// Қисми гурӯҳ дар «Тафсилот»: ном, акс, иштирокчиён, баромадан (014-AC2 – AC5).
export function GroupInfo({ chat, group }: { chat: Chat; group: Group }) {
  const t = useT();
  const me = useMe();
  const name = useChatName()(chat);
  const nameOf = usePersonName();
  const path = `/groups/${chat.id}`;
  const [dialog, setDialog] = useState<"add" | "leave" | null>(null);
  const [removing, setRemoving] = useState<Member | null>(null);
  const add = useGroupAction(chat.id, (accountIds: string[]) =>
    api<Chat>(`${path}/members`, { method: "POST", body: { accountIds } }),
  );
  const remove = useGroupAction(chat.id, (id: string) =>
    api<Chat>(`${path}/members/${id}`, { method: "DELETE" }),
  );
  const leave = useGroupAction(chat.id, () =>
    api<Chat>(`${path}/leave`, { method: "POST", body: {} }),
  );
  const isAdmin = group.adminId === me.id && !group.left;
  const canChange = !group.left && !chat.pending;
  const free = MAX_MEMBERS - group.members.length;
  return (
    <>
      <section className="flex flex-col items-center gap-2 border-b border-line px-6 py-4 text-center">
        <GroupPhoto chat={chat} canChange={canChange} />
        {canChange ? (
          <GroupTitle key={group.title ?? ""} chat={chat} title={group.title} />
        ) : (
          <p className="max-w-full font-semibold break-words">{name}</p>
        )}
        {group.left && (
          <p role="status" className="text-sm text-muted">
            {t.groups.left}
          </p>
        )}
      </section>
      <section className="border-b border-line py-3">
        <div className="flex min-h-11 items-center justify-between gap-2 px-6">
          <h3 className="font-semibold">
            {t.groups.count(group.members.length)}
          </h3>
          {isAdmin && (
            <Button
              variant="ghost"
              className="h-11 text-link"
              disabled={free < 1}
              onClick={() => setDialog("add")}
            >
              <UserPlus className="size-4.5" aria-hidden="true" />
              {t.groups.add}
            </Button>
          )}
        </div>
        <ul aria-label={t.groups.members}>
          {group.members.map((member) => {
            const person = (
              <>
                <PersonAvatar person={member} />
                <span className="min-w-0 text-sm">
                  <span className="block truncate font-semibold">
                    {member.id === me.id ? t.groups.you : nameOf(member)}
                  </span>
                  <span className="block truncate text-muted">
                    {member.id === group.adminId
                      ? t.groups.admin
                      : member.deleted
                        ? ""
                        : member.username}
                  </span>
                </span>
              </>
            );
            const row = "flex min-w-0 flex-1 items-center gap-3 rounded-lg";
            return (
              <li
                key={member.id}
                className="flex min-h-15 items-center gap-2 px-6"
              >
                {member.deleted ? (
                  <div className={row}>{person}</div>
                ) : (
                  <SafeLink href={`/${member.username}`} className={row}>
                    {person}
                  </SafeLink>
                )}
                {isAdmin && member.id !== me.id && (
                  <Button
                    variant="ghost"
                    className="h-11 text-danger-ink"
                    aria-label={t.groups.removeName(nameOf(member))}
                    onClick={() => setRemoving(member)}
                  >
                    {t.groups.remove}
                  </Button>
                )}
              </li>
            );
          })}
        </ul>
        {!group.left && (
          <button
            type="button"
            className="mt-1 flex min-h-13 w-full items-center px-6 text-left text-sm text-danger-ink -outline-offset-2 hover:bg-surface"
            onClick={() => setDialog("leave")}
          >
            {t.groups.leave}
          </button>
        )}
      </section>
      {dialog === "add" && (
        <PeoplePicker
          title={t.groups.add}
          action={t.groups.addAction}
          min={1}
          max={free}
          except={group.members.map((member) => member.id)}
          pending={add.isPending}
          onClose={() => setDialog(null)}
          onSubmit={(ids) =>
            add.mutate(ids, { onSuccess: () => setDialog(null) })
          }
        />
      )}
      {dialog === "leave" && (
        <ConfirmDialog
          title={t.groups.leaveTitle}
          text={
            isAdmin && group.members.length > 1
              ? `${t.groups.leaveHint} ${t.groups.leaveAdmin}`
              : t.groups.leaveHint
          }
          action={t.groups.leave}
          danger
          pending={leave.isPending}
          onClose={() => setDialog(null)}
          onConfirm={() =>
            leave.mutate(undefined, { onSuccess: () => setDialog(null) })
          }
        />
      )}
      {removing && (
        <ConfirmDialog
          title={t.groups.removeTitle(nameOf(removing))}
          text={t.groups.removeHint}
          action={t.groups.remove}
          danger
          pending={remove.isPending}
          onClose={() => setRemoving(null)}
          onConfirm={() =>
            remove.mutate(removing.id, { onSuccess: () => setRemoving(null) })
          }
        />
      )}
    </>
  );
}

export function GroupPhoto({
  chat,
  canChange,
}: {
  chat: Chat;
  canChange: boolean;
}) {
  const t = useT();
  const picker = useRef<HTMLInputElement>(null);
  const save = useGroupAction(chat.id, async (file: File | null) =>
    api<Chat>(`/groups/${chat.id}`, {
      method: "PATCH",
      body: { avatarMediaId: file && (await uploadAvatar(file)) },
    }),
  );
  return (
    <>
      <ChatAvatar chat={chat} className="size-20 text-3xl" />
      {canChange && (
        <div className="flex flex-wrap justify-center">
          <Button
            variant="ghost"
            className="h-11 text-link"
            pending={save.isPending}
            onClick={() => picker.current?.click()}
          >
            <Camera className="size-4.5" aria-hidden="true" />
            {t.groups.photo}
          </Button>
          {chat.group?.avatarMediaId && (
            <Button
              variant="ghost"
              className="h-11 text-danger-ink"
              disabled={save.isPending}
              onClick={() => save.mutate(null)}
            >
              {t.groups.removePhoto}
            </Button>
          )}
          <input
            ref={picker}
            type="file"
            hidden
            accept={AVATAR_TYPES.join(",")}
            aria-label={t.groups.photo}
            onChange={(event) => {
              const [file] = event.target.files ?? [];
              event.target.value = "";
              if (file) save.mutate(file);
            }}
          />
        </div>
      )}
    </>
  );
}

export function GroupTitle({
  chat,
  title,
}: {
  chat: Chat;
  title: string | null;
}) {
  const t = useT();
  const [text, setText] = useState(title ?? "");
  const save = useGroupAction(chat.id, (value: string) =>
    api<Chat>(`/groups/${chat.id}`, {
      method: "PATCH",
      body: { title: value || null },
    }),
  );
  const value = text.trim();
  return (
    <form
      className="flex w-full items-end gap-2"
      onSubmit={(event) => {
        event.preventDefault();
        if (value !== (title ?? "")) save.mutate(value);
      }}
    >
      <label className="flex min-w-0 flex-1 flex-col gap-1 text-left text-sm">
        <span className="font-semibold">{t.groups.name}</span>
        <input
          value={text}
          maxLength={MAX_TITLE}
          onChange={(event) => setText(event.target.value)}
          className="h-11 rounded-xl border border-line bg-transparent px-3 text-base md:text-sm"
        />
      </label>
      <Button
        type="submit"
        size="profile"
        variant="secondary"
        disabled={value === (title ?? "")}
        pending={save.isPending}
      >
        {t.groups.save}
      </Button>
    </form>
  );
}
