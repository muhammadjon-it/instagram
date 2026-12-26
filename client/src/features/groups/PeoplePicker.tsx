"use client";

import { cn } from "cn";
import { Check, X } from "lucide-react";
import { useEffect, useState } from "react";
import { useSharePeople, type SharePerson } from "@/features/direct/api";
import { RowsSkeleton } from "@/features/interactions/RowsSkeleton";
import { LoadError } from "@/features/profile/LoadError";
import { LoadMore } from "@/features/profile/LoadMore";
import { useT } from "@/shared/i18n/LocaleProvider";
import { Avatar } from "@/shared/ui/Avatar";
import { Button } from "@/shared/ui/button";
import { Dialog, DialogContent } from "@/shared/ui/dialog";
import { showToast } from "@/shared/ui/toast";
import { MAX_TITLE } from "./api";

// Интихоби одамон: барои гурӯҳи нав (бо ном) ва барои иловаи иштирокчӣ.
export function PeoplePicker({
  title,
  action,
  min,
  max,
  except = [],
  named = false,
  limit,
  pending,
  onSubmit,
  onClose,
}: {
  title: string;
  action: string;
  min: number;
  max: number;
  except?: string[];
  named?: boolean;
  limit?: string; // матни ҳад, агар гурӯҳ набошад
  pending: boolean;
  onSubmit: (accountIds: string[], name: string, people: SharePerson[]) => void;
  onClose: () => void;
}) {
  const t = useT();
  const [text, setText] = useState("");
  const [q, setQ] = useState("");
  useEffect(() => {
    const timer = setTimeout(() => setQ(text.trim()), text ? 300 : 0);
    return () => clearTimeout(timer);
  }, [text]);
  const [name, setName] = useState("");
  const [chosen, setChosen] = useState<SharePerson[]>([]);
  const query = useSharePeople(q);
  const people = query.data?.pages
    .flatMap((page) => page.people)
    .filter((person) => !except.includes(person.id));
  const toggle = (person: SharePerson) => {
    if (chosen.some((one) => one.id === person.id))
      return setChosen(chosen.filter((one) => one.id !== person.id));
    if (chosen.length >= max)
      return showToast(limit ?? t.groups.limit, "error");
    setChosen([...chosen, person]);
  };
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent title={title} className="md:w-[548px]">
        <div className="flex h-[min(560px,80dvh)] flex-col">
          {named && (
            <label className="flex shrink-0 flex-col border-b border-line px-4 py-2">
              <span className="text-sm font-semibold">{t.groups.name}</span>
              <input
                value={name}
                maxLength={MAX_TITLE}
                placeholder={t.groups.nameHint}
                onChange={(event) => setName(event.target.value)}
                className="h-11 bg-transparent text-base outline-none placeholder:text-muted md:text-sm"
              />
            </label>
          )}
          <div className="flex shrink-0 flex-wrap items-center gap-1.5 border-b border-line px-4 py-1">
            <span className="font-semibold">{t.direct.to}:</span>
            {chosen.map((person) => (
              <button
                key={person.id}
                type="button"
                aria-label={`${t.direct.remove}: ${person.username}`}
                onClick={() => toggle(person)}
                className="flex min-h-8 items-center gap-1 rounded-full bg-secondary px-3 text-sm pointer-coarse:min-h-11"
              >
                {person.username}
                <X className="size-3.5" aria-hidden="true" />
              </button>
            ))}
            <input
              autoFocus
              value={text}
              maxLength={100}
              aria-label={t.direct.search}
              placeholder={t.direct.search}
              onChange={(event) => setText(event.target.value)}
              className="h-11 min-w-30 flex-1 bg-transparent text-base outline-none placeholder:text-muted"
            />
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto py-2">
            {!people ? (
              query.error ? (
                <LoadError
                  error={query.error}
                  pending={query.isFetching}
                  onRetry={() => query.refetch()}
                />
              ) : (
                <RowsSkeleton />
              )
            ) : (
              <>
                <ul aria-label={t.direct.share.people}>
                  {people.map((person) => {
                    const on = chosen.some((one) => one.id === person.id);
                    return (
                      <li key={person.id}>
                        <button
                          type="button"
                          role="checkbox"
                          aria-checked={on}
                          aria-label={person.username}
                          onClick={() => toggle(person)}
                          className="flex min-h-15 w-full items-center gap-3 px-4 py-2 text-left -outline-offset-2 hover:bg-surface"
                        >
                          <Avatar
                            name={person.username}
                            mediaId={person.avatarMediaId}
                          />
                          <span className="min-w-0 flex-1 text-sm">
                            <span className="block truncate font-semibold">
                              {person.displayName || person.username}
                            </span>
                            <span className="block truncate text-muted">
                              {person.username}
                            </span>
                          </span>
                          <span
                            aria-hidden="true"
                            className={cn(
                              "flex size-6 shrink-0 items-center justify-center rounded-full border-2",
                              on ? "border-ink bg-ink text-bg" : "border-line",
                            )}
                          >
                            {on && <Check className="size-4" />}
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
                {!people.length && !query.hasNextPage && (
                  <p
                    role="status"
                    className="p-6 text-center text-sm text-muted"
                  >
                    {t.direct.nothing}
                  </p>
                )}
                <LoadMore query={query} />
              </>
            )}
          </div>
          <div className="shrink-0 p-4">
            <Button
              size="profile"
              className="w-full"
              disabled={chosen.length < min}
              pending={pending}
              onClick={() =>
                onSubmit(
                  chosen.map((person) => person.id),
                  name.trim(),
                  chosen,
                )
              }
            >
              {action}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
