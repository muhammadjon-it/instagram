"use client";

import { useMe } from "@/features/auth/session";
import { SMALL_DIALOG } from "@/features/profile/ConfirmDialog";
import { useT } from "@/shared/i18n/LocaleProvider";
import { Dialog, DialogContent } from "@/shared/ui/dialog";
import type { Group, Member, Message } from "./api";
import { PersonAvatar, usePersonName } from "./people";

// Касе, ки баъди паём дохил шуд, онро намебинад ва дар рӯйхат нест (014-AC9).
export function seenBy(
  group: Group,
  message: Pick<Message, "seq" | "createdAt">,
  meId: string,
) {
  const people = group.members.filter(
    (member) =>
      member.id !== meId &&
      new Date(member.joinedAt) <= new Date(message.createdAt),
  );
  return {
    seen: people.filter((member) => member.seenSeq >= message.seq),
    waiting: people.filter((member) => member.seenSeq < message.seq),
  };
}

export function SeenDialog({
  group,
  message,
  onClose,
}: {
  group: Group;
  message: Message;
  onClose: () => void;
}) {
  const t = useT();
  const { seen, waiting } = seenBy(group, message, useMe().id);
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent title={t.groups.whoSaw} className={SMALL_DIALOG}>
        <div className="py-2">
          {seen.length ? (
            <People people={seen} label={t.groups.whoSaw} />
          ) : (
            <p className="px-5 py-4 text-center text-sm text-muted">
              {t.groups.nobody}
            </p>
          )}
          {waiting.length > 0 && (
            <>
              <h3 className="px-5 pt-3 pb-1 text-sm font-semibold text-muted">
                {t.groups.notSeen}
              </h3>
              <People people={waiting} label={t.groups.notSeen} />
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

function People({ people, label }: { people: Member[]; label: string }) {
  const nameOf = usePersonName();
  return (
    <ul aria-label={label}>
      {people.map((person) => (
        <li key={person.id} className="flex items-center gap-3 px-5 py-2">
          <PersonAvatar person={person} />
          <span className="min-w-0 truncate text-sm font-semibold">
            {nameOf(person)}
          </span>
        </li>
      ))}
    </ul>
  );
}
