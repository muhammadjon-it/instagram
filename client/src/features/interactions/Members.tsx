"use client";

import { useQuery } from "@tanstack/react-query";
import { UserPlus, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useMe } from "@/features/auth/session";
import { PeoplePicker } from "@/features/groups/PeoplePicker";
import { SMALL_DIALOG } from "@/features/profile/ConfirmDialog";
import { LoadError } from "@/features/profile/LoadError";
import { api } from "@/shared/api/client";
import { useT } from "@/shared/i18n/LocaleProvider";
import { Avatar } from "@/shared/ui/Avatar";
import { Button } from "@/shared/ui/button";
import { Dialog, DialogContent } from "@/shared/ui/dialog";
import { startProgress } from "@/shared/ui/NavProgress";
import {
  useCollectionAction,
  useFail,
  type Account,
  type Collection,
} from "./api";
import { RowsSkeleton } from "./RowsSkeleton";

const MAX_MEMBERS = 10;

// Даъватҳо ба маҷмуаи муштарак, болои рӯйхат (018-AC18).
export function CollectionInvites({
  collections,
}: {
  collections: Collection[];
}) {
  const words = useT().options;
  const answer = useCollectionAction(
    ({ id, accept }: { id: string; accept: boolean }) =>
      accept
        ? api(`/collections/${id}/accept`, { method: "POST" })
        : api(`/collections/${id}/members/me`, { method: "DELETE" }),
    useFail(),
  );
  return collections
    .filter((one) => one.role === "INVITED")
    .map(({ id, name, owner }) => (
      <div
        key={id}
        role="group"
        aria-label={name}
        className="mx-4 mt-3 flex flex-wrap items-center gap-2 rounded-xl bg-surface p-3 text-sm md:mx-0"
      >
        <p className="min-w-40 flex-1">
          <span className="block font-semibold">{name}</span>
          {words.invitedBy(owner.username)}
        </p>
        <Button
          disabled={answer.isPending}
          onClick={() => answer.mutate({ id, accept: true })}
        >
          {words.accept}
        </Button>
        <Button
          variant="secondary"
          disabled={answer.isPending}
          onClick={() => answer.mutate({ id, accept: false })}
        >
          {words.decline}
        </Button>
      </div>
    ));
}

type Member = Account & { status: "PENDING" | "ACCEPTED" };

export function MembersDialog({
  collection,
  onClose,
}: {
  collection: Collection;
  onClose: () => void;
}) {
  const t = useT();
  const words = t.options;
  const me = useMe();
  const router = useRouter();
  const [inviting, setInviting] = useState(false);
  const { id, owner } = collection;
  const isOwner = collection.role === "OWNER";
  const query = useQuery({
    queryKey: ["collections", "members", id],
    queryFn: () => api<{ members: Member[] }>(`/collections/${id}/members`),
    staleTime: 0,
  });
  const fail = useFail();
  const dismiss = useCollectionAction(
    (accountId: string) =>
      api(`/collections/${id}/members/${accountId}`, { method: "DELETE" }),
    fail,
  );
  // Яке рад шуд: боқимонда даъват шудаанд, рӯйхат ҳолати ҳақиқиро нишон медиҳад.
  const invite = useCollectionAction(async (ids: string[]) => {
    for (const accountId of ids)
      await api(`/collections/${id}/members/${accountId}`, { method: "PUT" });
  }, fail);
  const members = query.data?.members;
  if (inviting)
    return (
      <PeoplePicker
        title={words.inviteFriends}
        action={words.invite}
        min={1}
        max={MAX_MEMBERS - (members?.length ?? 0)}
        limit={words.membersLimit}
        except={[me.id, ...(members ?? []).map((one) => one.id)]}
        pending={invite.isPending}
        onSubmit={(ids) =>
          invite.mutate(ids, {
            onSettled() {
              void query.refetch();
              setInviting(false);
            },
          })
        }
        onClose={() => setInviting(false)}
      />
    );
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent title={words.members} className={SMALL_DIALOG}>
        <div className="flex max-h-[70dvh] flex-col gap-2 overflow-y-auto p-5 text-sm">
          <Row person={owner} note={words.owner} />
          {members ? (
            members.map((person) => (
              <Row
                key={person.id}
                person={person}
                note={person.status === "PENDING" ? words.memberInvited : ""}
              >
                {isOwner && (
                  <Button
                    variant="ghost"
                    size="icon"
                    disabled={dismiss.isPending}
                    aria-label={words.dismiss(person.username)}
                    onClick={() => dismiss.mutate(person.id)}
                  >
                    <X className="size-4" aria-hidden="true" />
                  </Button>
                )}
              </Row>
            ))
          ) : query.error ? (
            <LoadError
              error={query.error}
              pending={query.isFetching}
              onRetry={() => query.refetch()}
            />
          ) : (
            <RowsSkeleton />
          )}
          {members?.length === 0 && (
            <p className="text-muted">{words.noMembers}</p>
          )}
          {isOwner
            ? members &&
              members.length < MAX_MEMBERS && (
                <Button
                  size="profile"
                  variant="secondary"
                  onClick={() => setInviting(true)}
                >
                  <UserPlus className="size-4" aria-hidden="true" />
                  {words.inviteFriends}
                </Button>
              )
            : members && (
                <Button
                  size="profile"
                  variant="secondary"
                  pending={dismiss.isPending}
                  onClick={() =>
                    dismiss.mutate("me", {
                      onSuccess() {
                        startProgress("/saved");
                        router.replace("/saved");
                      },
                    })
                  }
                >
                  {words.leave}
                </Button>
              )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

function Row({
  person,
  note,
  children,
}: {
  person: Account;
  note: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="flex min-h-12 items-center gap-3">
      <Avatar
        name={person.username}
        mediaId={person.avatarMediaId}
        className="size-8 text-xs"
      />
      <span className="min-w-0 flex-1 truncate font-semibold">
        {person.username}
      </span>
      {note && <span className="text-xs text-muted">{note}</span>}
      {children}
    </div>
  );
}
