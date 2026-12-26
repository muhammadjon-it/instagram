"use client";

import { ChevronRight, Trash2 } from "lucide-react";
import { useMemo, useState } from "react";
import { AccountPicker } from "@/features/interactions/AccountPicker";
import { ConfirmDialog } from "@/features/profile/ConfirmDialog";
import { LoadError } from "@/features/profile/LoadError";
import { useT } from "@/shared/i18n/LocaleProvider";
import { Button } from "@/shared/ui/button";
import { Dialog, DialogContent } from "@/shared/ui/dialog";
import { Input } from "@/shared/ui/input";
import { Skeleton } from "@/shared/ui/skeleton";
import {
  createList,
  deleteList,
  HIDDEN,
  MAX_LISTS,
  MAX_NAME,
  renameList,
  useListAction,
  listPeopleHook,
  usePeopleLists,
  setPersonHook,
  type PeopleList,
} from "./api";

const ROW =
  "flex min-h-13 w-full items-center justify-between gap-3 rounded-xl border border-line px-4 py-2 text-left hover:bg-surface";

// Settings → «Рӯйхатҳои ман»: рӯйхатҳои номдор ва пинҳон кардани Story (R-163, R-179).
export function ListsSection() {
  const t = useT();
  const words = t.lists;
  const query = usePeopleLists();
  const [name, setName] = useState("");
  const [open, setOpen] = useState<PeopleList | "hidden" | null>(null);
  const [removing, setRemoving] = useState<PeopleList | null>(null);
  const create = useListAction(createList);
  const remove = useListAction(deleteList);
  const { data } = query;
  if (!data)
    return query.error ? (
      <LoadError
        error={query.error}
        pending={query.isFetching}
        onRetry={() => query.refetch()}
      />
    ) : (
      <Skeleton className="h-40" />
    );
  return (
    <div className="flex flex-col gap-8">
      <section className="flex flex-col gap-3">
        <button type="button" className={ROW} onClick={() => setOpen("hidden")}>
          <span>
            <span className="block">{words.hidden}</span>
            <span className="block text-sm text-muted">
              {words.count(data.hidden)}
            </span>
          </span>
          <ChevronRight className="size-5 shrink-0" aria-hidden="true" />
        </button>
        <p className="text-sm text-muted">{words.hiddenHint}</p>
      </section>
      <section className="flex flex-col gap-3">
        <h2 className="font-semibold">{words.title}</h2>
        <p className="text-sm text-muted">{words.hint}</p>
        {!data.lists.length && <p role="status">{words.empty}</p>}
        <ul className="flex flex-col gap-2">
          {data.lists.map((list) => (
            <li key={list.id} className="flex items-center gap-1">
              <button
                type="button"
                className={ROW}
                aria-label={words.editNamed(list.name)}
                onClick={() => setOpen(list)}
              >
                <span className="min-w-0">
                  <span className="block truncate">{list.name}</span>
                  <span className="block text-sm text-muted">
                    {words.count(list.count)}
                  </span>
                </span>
                <ChevronRight className="size-5 shrink-0" aria-hidden="true" />
              </button>
              <Button
                variant="ghost"
                size="icon"
                aria-label={words.removeNamed(list.name)}
                onClick={() => setRemoving(list)}
              >
                <Trash2 className="size-4.5" aria-hidden="true" />
              </Button>
            </li>
          ))}
        </ul>
        {data.lists.length < MAX_LISTS && (
          <form
            className="flex gap-2"
            onSubmit={(event) => {
              event.preventDefault();
              if (!name.trim() || create.isPending) return;
              create.mutate(name.trim(), { onSuccess: () => setName("") });
            }}
          >
            <Input
              value={name}
              maxLength={MAX_NAME}
              aria-label={words.new}
              placeholder={words.new}
              onChange={(event) => setName(event.target.value)}
            />
            <Button
              type="submit"
              className="h-11 shrink-0"
              disabled={!name.trim()}
              pending={create.isPending}
            >
              {words.create}
            </Button>
          </form>
        )}
      </section>
      {open && (
        <PeopleDialog
          list={open === "hidden" ? null : open}
          onClose={() => setOpen(null)}
        />
      )}
      {removing && (
        <ConfirmDialog
          title={words.removeTitle(removing.name)}
          text={words.removeHint}
          action={words.remove}
          danger
          pending={remove.isPending}
          onClose={() => setRemoving(null)}
          onConfirm={() =>
            remove.mutate(removing.id, { onSuccess: () => setRemoving(null) })
          }
        />
      )}
    </div>
  );
}

function PeopleDialog({
  list,
  onClose,
}: {
  list: PeopleList | null; // null: пинҳон кардани Story
  onClose: () => void;
}) {
  const t = useT();
  const words = t.lists;
  const id = list?.id ?? HIDDEN;
  // Ҳамон hook-ҳо то пӯшидани равзана.
  const useList = useMemo(() => listPeopleHook(id), [id]);
  const useSet = useMemo(() => setPersonHook(id), [id]);
  const [name, setName] = useState(list?.name ?? "");
  const rename = useListAction(renameList);
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        title={list?.name ?? words.hidden}
        className="md:w-[440px]"
      >
        <div className="flex flex-col gap-4 overflow-y-auto p-4">
          {list && (
            <form
              className="flex gap-2"
              onSubmit={(event) => {
                event.preventDefault();
                rename.mutate({ id, name: name.trim() });
              }}
            >
              <Input
                value={name}
                maxLength={MAX_NAME}
                aria-label={words.name}
                onChange={(event) => setName(event.target.value)}
              />
              <Button
                type="submit"
                variant="secondary"
                className="h-11 shrink-0"
                pending={rename.isPending}
                disabled={!name.trim() || name.trim() === list.name}
              >
                {words.save}
              </Button>
            </form>
          )}
          <AccountPicker
            words={{
              ...words.people,
              hint: list ? words.people.hint : words.hiddenHint,
            }}
            useList={useList}
            useSet={useSet}
          />
        </div>
      </DialogContent>
    </Dialog>
  );
}
