"use client";

import { useState, type ReactNode } from "react";
import { useSharePeople } from "@/features/direct/api";
import { useDebounced } from "@/features/interactions/AccountPicker";
import { ConfirmDialog, SMALL_DIALOG } from "@/features/profile/ConfirmDialog";
import { useT } from "@/shared/i18n/LocaleProvider";
import { Avatar } from "@/shared/ui/Avatar";
import { Button } from "@/shared/ui/button";
import { Dialog, DialogContent } from "@/shared/ui/dialog";
import { Input } from "@/shared/ui/input";
import {
  useLiveAction,
  useQuestions,
  useViewers,
  type Live,
  type Person,
} from "./api";

const Row = ({
  person,
  note,
  children,
}: {
  person: Person;
  note?: string;
  children?: ReactNode;
}) => (
  <li className="flex min-h-14 flex-wrap items-center gap-3 py-1.5">
    <Avatar name={person.username} mediaId={person.avatarMediaId} />
    <span className="min-w-0 flex-1 text-sm">
      <span className="block truncate font-semibold">{person.username}</span>
      <span className="block truncate text-muted">
        {note ?? person.displayName}
      </span>
    </span>
    {children}
  </li>
);

// Тамошобинон ва даъват. Инро танҳо пахшкунанда мекушояд (015-AC11, 015-AC19).
export function PeoplePanel({
  live,
  onClose,
}: {
  live: Live;
  onClose: () => void;
}) {
  const t = useT();
  const action = useLiveAction(live.id);
  const viewers = useViewers(live.id).data?.viewers;
  const [text, setText] = useState("");
  const [kicked, setKicked] = useState<Person | null>(null);
  const q = useDebounced(text.trim());
  const found = useSharePeople(q);
  const statusOf = (id: string) =>
    live.guests.find((row) => row.id === id)?.status;
  const invite = ({ id, username }: Person) => {
    const status = statusOf(id);
    if (status === "JOINED") return null;
    return (
      <Button
        disabled={status === "INVITED"}
        pending={
          action.isPending &&
          (action.variables?.body as { accountId?: string })?.accountId === id
        }
        aria-label={`${t.live.invite}: ${username}`}
        onClick={() =>
          action.mutate({
            path: "/guests",
            method: "POST",
            body: { accountId: id },
          })
        }
      >
        {status === "INVITED" ? t.live.invited : t.live.invite}
      </Button>
    );
  };
  const note = (id: string) =>
    statusOf(id) === "DECLINED" ? t.live.declined : undefined;
  if (kicked)
    return (
      <ConfirmDialog
        title={t.live.kickTitle(kicked.username)}
        text={t.live.kickHint}
        action={t.live.kick}
        danger
        pending={action.isPending}
        onConfirm={() =>
          action.mutate(
            { path: `/viewers/${kicked.id}`, method: "DELETE" },
            { onSuccess: () => setKicked(null) },
          )
        }
        onClose={() => setKicked(null)}
      />
    );
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent title={t.live.viewersTitle} className={SMALL_DIALOG}>
        <div className="flex flex-col gap-3 p-4">
          <Input
            type="search"
            value={text}
            aria-label={t.live.search}
            placeholder={t.live.search}
            onChange={(event) => setText(event.target.value)}
          />
          {q ? (
            <ul aria-label={t.live.inviteTitle}>
              {found.data?.pages[0].people.map((person) => (
                <Row
                  key={person.id}
                  person={person as Person}
                  note={note(person.id)}
                >
                  {invite(person as Person)}
                </Row>
              ))}
            </ul>
          ) : viewers?.length ? (
            <ul>
              {viewers.map((person) => (
                <Row key={person.id} person={person} note={note(person.id)}>
                  {invite(person)}
                  <Button
                    variant="secondary"
                    aria-label={`${t.live.kick}: ${person.username}`}
                    onClick={() => setKicked(person)}
                  >
                    {t.live.remove}
                  </Button>
                </Row>
              ))}
            </ul>
          ) : (
            <p className="py-6 text-center text-sm text-muted">
              {t.live.noViewers}
            </p>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function QuestionsPanel({
  live,
  onClose,
}: {
  live: Live;
  onClose: () => void;
}) {
  const t = useT();
  const action = useLiveAction(live.id);
  const { data } = useQuestions(live.id, true);
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent title={t.live.questions} className={SMALL_DIALOG}>
        {data?.questions.length ? (
          <ul className="flex flex-col gap-3 p-4">
            {data.questions.map((row) => {
              const shown = live.question?.id === row.id;
              return (
                <li key={row.id} className="flex items-start gap-3 text-sm">
                  <Avatar
                    name={row.author.username}
                    mediaId={row.author.avatarMediaId}
                  />
                  <p className="min-w-0 flex-1 break-words">
                    <span className="block font-semibold">
                      {row.author.username}
                    </span>
                    {row.body}
                    {row.answered && !shown && (
                      <span className="block text-xs text-muted">
                        {t.live.answered}
                      </span>
                    )}
                  </p>
                  <Button
                    variant={shown ? "secondary" : "primary"}
                    pending={action.isPending}
                    onClick={() =>
                      action.mutate({
                        body: { shownQuestionId: shown ? null : row.id },
                      })
                    }
                  >
                    {shown ? t.live.hide : t.live.show}
                  </Button>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="p-8 text-center text-sm text-muted">
            {t.live.noQuestions}
          </p>
        )}
      </DialogContent>
    </Dialog>
  );
}
