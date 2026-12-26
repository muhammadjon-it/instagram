"use client";

import { useState } from "react";
import { countCharacters } from "@/features/posts/captionText";
import { SMALL_DIALOG } from "@/features/profile/ConfirmDialog";
import { LoadError } from "@/features/profile/LoadError";
import { Toggle } from "@/features/profile/Toggle";
import { api } from "@/shared/api/client";
import { errorText } from "@/shared/i18n/errorText";
import { useT } from "@/shared/i18n/LocaleProvider";
import { Button } from "@/shared/ui/button";
import { Dialog, DialogContent } from "@/shared/ui/dialog";
import { Field } from "@/shared/ui/input";
import {
  useCollectionAction,
  useCollections,
  useFail,
  type Collection,
} from "./api";
import { RowsSkeleton } from "./RowsSkeleton";

const MAX_NAME = 50;

// Сохтан ё иваз кардани ном. Хато назди майдон меояд, матн мемонад.
export function CollectionForm({
  collection,
  postId,
  onDone,
}: {
  collection?: Collection;
  postId?: string;
  onDone: () => void;
}) {
  const t = useT();
  const [name, setName] = useState(collection?.name ?? "");
  const [checked, setChecked] = useState(false);
  // Агар танҳо қадами дуюм ноком шавад, такрор маҷмуаи дуюм намесозад.
  const [created, setCreated] = useState<Collection>();
  const save = useCollectionAction(async (body: { name: string }) => {
    if (collection)
      return api(`/collections/${collection.id}`, { method: "PATCH", body });
    const target =
      created ??
      (await api<Collection>("/collections", { method: "POST", body }));
    setCreated(target);
    if (postId)
      await api(`/collections/${target.id}/posts/${postId}`, { method: "PUT" });
  });
  const problem = !name.trim()
    ? t.interactions.nameEmpty
    : countCharacters(name.trim()) > MAX_NAME
      ? t.interactions.nameTooLong
      : undefined;
  return (
    <form
      noValidate
      className="flex flex-col gap-3"
      onSubmit={(event) => {
        event.preventDefault();
        setChecked(true);
        if (!problem) save.mutate({ name }, { onSuccess: onDone });
      }}
    >
      <Field
        label={t.interactions.collectionName}
        value={name}
        error={
          (checked && problem) ||
          (save.error ? errorText(t, save.error) : undefined)
        }
        onChange={(event) => {
          setName(event.target.value);
          setCreated(undefined);
        }}
      />
      <Button type="submit" size="profile" pending={save.isPending}>
        {collection ? t.interactions.apply : t.interactions.create}
      </Button>
    </form>
  );
}

export function CollectionDialog({
  collection,
  onClose,
}: {
  collection?: Collection;
  onClose: () => void;
}) {
  const t = useT();
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        title={
          collection ? t.interactions.rename : t.interactions.newCollection
        }
        className={SMALL_DIALOG}
      >
        <div className="p-5">
          <CollectionForm collection={collection} onDone={onClose} />
        </div>
      </DialogContent>
    </Dialog>
  );
}

// Пост дар кадом маҷмуаҳо меистад.
export function PostCollections({
  postId,
  onClose,
}: {
  postId: string;
  onClose: () => void;
}) {
  const t = useT();
  const { data, error, isFetching, refetch } = useCollections(postId);
  const [adding, setAdding] = useState(false);
  const change = useCollectionAction(
    ({ id, on }: { id: string; on: boolean }) =>
      api(`/collections/${id}/posts/${postId}`, {
        method: on ? "PUT" : "DELETE",
      }),
    useFail(),
  );
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        title={t.interactions.collections}
        className={SMALL_DIALOG}
      >
        <div className="flex flex-col gap-3 p-5">
          {data ? (
            data.collections
              .filter(({ role }) => role !== "INVITED")
              .map(({ id, name, hasPost = false, canRemove }) => (
                <Toggle
                  key={id}
                  label={name}
                  checked={hasPost}
                  // Иловаи узви дигарро танҳо соҳиби маҷмуа мегирад (018-AC19).
                  disabled={change.isPending || (hasPost && !canRemove)}
                  onChange={(on) => change.mutate({ id, on })}
                />
              ))
          ) : error ? (
            <LoadError error={error} pending={isFetching} onRetry={refetch} />
          ) : (
            <RowsSkeleton />
          )}
          {adding ? (
            <CollectionForm postId={postId} onDone={() => setAdding(false)} />
          ) : (
            <Button
              variant="secondary"
              size="profile"
              onClick={() => setAdding(true)}
            >
              {t.interactions.newCollection}
            </Button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
