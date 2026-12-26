"use client";

import { cn } from "cn";
import { Check } from "lucide-react";
import { useMe } from "@/features/auth/session";
import { api } from "@/shared/api/client";
import { useT } from "@/shared/i18n/LocaleProvider";
import {
  canReact,
  useMessageAction,
  type AnyMessage,
  type Chat,
  type Message,
  type Poll,
} from "./api";
import { usePersonName } from "./people";

export const CARD =
  "flex w-72 max-w-full flex-col gap-2 rounded-[18px] border border-line bg-bg p-3 text-sm";

// Пурсиш: натиҷа бо канали зинда бе Refresh нав мешавад (R-172).
export function PollCard({
  chat,
  message,
  poll,
}: {
  chat: Chat;
  message: Message;
  poll: Poll;
}) {
  const t = useT();
  const words = t.chatCards;
  const me = useMe();
  const nameOf = usePersonName();
  const vote = useMessageAction((options: number[]) =>
    api<AnyMessage>(`/messages/${message.id}/vote`, {
      method: "PUT",
      body: { options },
    }),
  );
  const close = useMessageAction(() =>
    api<AnyMessage>(`/messages/${message.id}/close`, {
      method: "POST",
      body: {},
    }),
  );
  const total = poll.options.reduce((sum, one) => sum + one.voters.length, 0);
  const open = !poll.closed && canReact(chat);
  const pick = (index: number) => {
    const mine = poll.options.flatMap((one, i) => (one.mine ? [i] : []));
    const has = mine.includes(index);
    vote.mutate(
      has
        ? mine.filter((i) => i !== index)
        : poll.multiple
          ? [...mine, index]
          : [index],
    );
  };
  return (
    <section aria-label={poll.question} className={CARD}>
      <p className="font-semibold break-words">{poll.question}</p>
      {poll.multiple && !poll.closed && (
        <p className="text-xs text-muted">{words.many}</p>
      )}
      <ul className="flex flex-col gap-1.5">
        {poll.options.map((option, index) => (
          <li key={option.text}>
            <button
              type="button"
              aria-pressed={option.mine}
              disabled={!open || vote.isPending}
              title={option.voters.map(nameOf).join(", ") || undefined}
              onClick={() => pick(index)}
              className={cn(
                "relative flex min-h-11 w-full items-center gap-2 overflow-hidden rounded-xl border px-3 text-left",
                option.mine ? "border-primary" : "border-line",
              )}
            >
              <span
                aria-hidden="true"
                className="absolute inset-y-0 left-0 bg-primary/20"
                style={{
                  width: `${total ? (option.voters.length / total) * 100 : 0}%`,
                }}
              />
              {option.mine && (
                <Check
                  className="relative size-4 shrink-0"
                  aria-hidden="true"
                />
              )}
              <span className="relative min-w-0 flex-1 break-words">
                {option.text}
              </span>
              <span className="relative shrink-0 text-muted">
                <span aria-hidden="true">{option.voters.length}</span>
                <span className="sr-only">
                  {words.votes(option.voters.length)}
                </span>
              </span>
            </button>
          </li>
        ))}
      </ul>
      {poll.closed ? (
        <p className="text-xs text-muted">{words.closed}</p>
      ) : (
        message.senderId === me.id &&
        chat.canSend && (
          <button
            type="button"
            disabled={close.isPending}
            onClick={() => close.mutate(undefined)}
            className="min-h-9 self-start font-semibold text-link"
          >
            {words.closePoll}
          </button>
        )
      )}
    </section>
  );
}
