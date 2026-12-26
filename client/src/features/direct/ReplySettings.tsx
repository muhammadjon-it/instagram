"use client";

import { useId, useState } from "react";
import { api } from "@/shared/api/client";
import { useT } from "@/shared/i18n/LocaleProvider";
import { Button } from "@/shared/ui/button";
import { Dialog, DialogContent } from "@/shared/ui/dialog";
import { Input } from "@/shared/ui/input";
import {
  MAX_REPLIES,
  useReplies,
  useReplyAction,
  type QuickReply,
} from "./quickReplies";

// Рӯйхати ҷавобҳои тайёр дар танзими Business (R-175).
export function ReplySettings() {
  const words = useT().chatCards;
  const { data } = useReplies();
  const [editing, setEditing] = useState<QuickReply | "new" | null>(null);
  const remove = useReplyAction((id: string) =>
    api(`/business/replies/${id}`, { method: "DELETE" }),
  );
  if (!data) return null;
  return (
    <section aria-labelledby="quick-replies" className="flex flex-col gap-3">
      <h2 id="quick-replies" className="font-semibold">
        {words.replies}
      </h2>
      <p className="text-sm text-muted">{words.repliesHint}</p>
      <ul className="divide-y divide-line text-sm">
        {data.replies.map((one) => (
          <li key={one.id} className="flex items-center gap-2 py-2">
            <span className="min-w-0 flex-1">
              <span className="block font-semibold">/{one.shortcut}</span>
              <span className="block truncate text-muted">{one.body}</span>
            </span>
            <Button variant="ghost" onClick={() => setEditing(one)}>
              {words.edit}
            </Button>
            <Button
              variant="ghost"
              className="text-danger-ink"
              disabled={remove.isPending}
              onClick={() => remove.mutate(one.id)}
            >
              {words.remove}
            </Button>
          </li>
        ))}
      </ul>
      {data.replies.length < MAX_REPLIES && (
        <Button
          variant="secondary"
          size="profile"
          onClick={() => setEditing("new")}
        >
          {words.addReply}
        </Button>
      )}
      {editing && (
        <ReplyDialog
          reply={editing === "new" ? null : editing}
          onClose={() => setEditing(null)}
        />
      )}
    </section>
  );
}

function ReplyDialog({
  reply,
  onClose,
}: {
  reply: QuickReply | null;
  onClose: () => void;
}) {
  const words = useT().chatCards;
  const id = useId();
  const [shortcut, setShortcut] = useState(reply?.shortcut ?? "");
  const [body, setBody] = useState(reply?.body ?? "");
  const valid =
    /^\/?[\p{L}\p{N}_-]{1,20}$/u.test(shortcut.trim()) && body.trim() !== "";
  const save = useReplyAction(() =>
    api(reply ? `/business/replies/${reply.id}` : "/business/replies", {
      method: reply ? "PATCH" : "POST",
      body: { shortcut, body },
    }),
  );
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        title={reply ? words.edit : words.addReply}
        className="md:w-[420px]"
      >
        <form
          className="flex flex-col gap-3 p-5 text-sm"
          onSubmit={(event) => {
            event.preventDefault();
            if (valid) save.mutate(undefined, { onSuccess: onClose });
          }}
        >
          <label htmlFor={`${id}-word`}>{words.shortcut}</label>
          <Input
            id={`${id}-word`}
            value={shortcut}
            maxLength={21}
            aria-describedby={`${id}-hint`}
            onChange={(event) => setShortcut(event.target.value)}
          />
          <p id={`${id}-hint`} className="text-xs text-muted">
            {words.shortcutHint}
          </p>
          <label htmlFor={`${id}-text`}>{words.text}</label>
          <textarea
            id={`${id}-text`}
            rows={4}
            maxLength={1000}
            value={body}
            className="rounded-field border border-line bg-bg px-4 py-2 text-base"
            onChange={(event) => setBody(event.target.value)}
          />
          <Button
            type="submit"
            size="profile"
            disabled={!valid}
            pending={save.isPending}
          >
            {words.save}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
