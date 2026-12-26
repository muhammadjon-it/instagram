"use client";

import { Check, ChevronDown, Star, Users, UserPlus } from "lucide-react";
import { Popover } from "radix-ui";
import { useState, type ReactNode } from "react";
import { useT } from "@/shared/i18n/LocaleProvider";
import { Avatar } from "@/shared/ui/Avatar";
import { usePeople, type ListName } from "./api";

const MODES = ["friends", "close", "custom"] as const;
type Mode = (typeof MODES)[number];
const ICONS = { friends: Users, close: Star, custom: UserPlus };

// Кӣ мегирад. Пешакӣ «Дӯстон» интихоб шудааст, пас баъди акс танҳо «Фиристодан» мемонад.
export function useAudience() {
  const { data, error, refetch } = usePeople();
  const [mode, setMode] = useState<Mode | null>(null);
  // Кӣ аз кадом рӯйхат: сервер ҳуқуқро аз рӯйи ҳамон рӯйхат месанҷад.
  const [chosen, setChosen] = useState<Record<string, ListName>>({});
  const current: Mode =
    mode ??
    (data && !data.friends.length && data.close.length ? "close" : "friends");
  const idsOf = (name: ListName) =>
    current === "custom"
      ? Object.keys(chosen).filter((id) => chosen[id] === name)
      : current === name
        ? (data?.[name] ?? []).map(({ id }) => id)
        : [];
  const [friends, close] = [idsOf("friends"), idsOf("close")];
  return {
    data,
    error,
    refetch,
    mode: current,
    setMode,
    chosen,
    setChosen,
    friends,
    close,
    total: friends.length + close.length,
  };
}
export type AudienceState = ReturnType<typeof useAudience>;

export function AudiencePicker({
  audience,
  disabled,
}: {
  audience: AudienceState;
  disabled?: boolean;
}) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const { data, mode, setMode, total } = audience;
  const Icon = ICONS[mode];
  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger asChild>
        <button
          type="button"
          disabled={disabled}
          aria-label={`${t.instants.audience}: ${t.instants.modes[mode]}`}
          className="flex h-11 items-center gap-2 rounded-full bg-white/15 pr-3 pl-1.5 font-semibold disabled:opacity-50"
        >
          <span className="flex size-8 items-center justify-center rounded-full bg-primary">
            <Icon className="size-4" aria-hidden="true" />
          </span>
          {t.instants.modes[mode]}
          {mode === "custom" && total > 0 && ` (${total})`}
          <ChevronDown className="size-4" aria-hidden="true" />
        </button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          side="top"
          sideOffset={8}
          collisionPadding={12}
          data-theme="dark"
          aria-label={t.instants.audience}
          className="z-50 max-h-[60dvh] w-80 overflow-y-auto rounded-3xl border border-line bg-popover p-2 text-sm text-ink shadow-2xl outline-none"
        >
          <div role="radiogroup" aria-label={t.instants.audience}>
            {MODES.map((name) => {
              const Mark = ICONS[name];
              return (
                <button
                  key={name}
                  type="button"
                  role="radio"
                  aria-checked={mode === name}
                  onClick={() => {
                    setMode(name);
                    if (name !== "custom") setOpen(false);
                  }}
                  className="flex min-h-14 w-full items-center gap-3 rounded-2xl px-2 text-left hover:bg-surface"
                >
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-secondary">
                    <Mark className="size-5" aria-hidden="true" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold">
                      {t.instants.modes[name]}
                    </span>
                    <span className="block text-xs text-muted">
                      {name === "custom"
                        ? t.instants.customHint
                        : t.instants.people(data?.[name].length ?? 0)}
                    </span>
                  </span>
                  {mode === name && (
                    <Check className="size-5 text-link" aria-hidden="true" />
                  )}
                </button>
              );
            })}
          </div>
          {mode === "custom" && <People audience={audience} />}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}

function People({
  audience: { data, chosen, setChosen },
}: {
  audience: AudienceState;
}) {
  const t = useT();
  const [tab, setTab] = useState<ListName | null>(null);
  const list = tab ?? (data && !data.close.length ? "friends" : "close");
  const rows = data?.[list] ?? [];
  const pick = (ids: string[], on: boolean) =>
    setChosen((old) => {
      const next = { ...old };
      for (const id of ids)
        if (!on) delete next[id];
        else next[id] ??= list;
      return next;
    });
  return (
    <div className="mt-1 border-t border-line pt-2">
      <div
        role="tablist"
        aria-label={t.instants.modes.custom}
        className="flex gap-1"
      >
        {(["close", "friends"] as const).map((name) => (
          <button
            key={name}
            type="button"
            role="tab"
            aria-selected={list === name}
            onClick={() => setTab(name)}
            className="min-h-11 flex-1 rounded-full px-2 text-xs font-semibold text-muted aria-selected:bg-secondary aria-selected:text-ink"
          >
            {t.instants.lists[name]}
          </button>
        ))}
      </div>
      {rows.length ? (
        <>
          <Row
            checked={rows.every(({ id }) => chosen[id])}
            onChange={(on) =>
              pick(
                rows.map(({ id }) => id),
                on,
              )
            }
          >
            <span className="flex-1 font-semibold">{t.instants.all}</span>
          </Row>
          {rows.map((person) => (
            <Row
              key={person.id}
              checked={Boolean(chosen[person.id])}
              onChange={(on) => pick([person.id], on)}
            >
              <Avatar
                name={person.username}
                mediaId={person.avatarMediaId}
                className="size-9"
              />
              <span className="min-w-0 flex-1 truncate">{person.username}</span>
            </Row>
          ))}
        </>
      ) : (
        <p className="p-6 text-center text-muted">{t.instants.nobody[list]}</p>
      )}
    </div>
  );
}

const Row = ({
  checked,
  onChange,
  children,
}: {
  checked: boolean;
  onChange: (on: boolean) => void;
  children: ReactNode;
}) => (
  <label className="flex min-h-12 cursor-pointer items-center gap-3 px-2">
    {children}
    <input
      type="checkbox"
      checked={checked}
      onChange={(event) => onChange(event.target.checked)}
      className="size-5 shrink-0 accent-primary"
    />
  </label>
);
