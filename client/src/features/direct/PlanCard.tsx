"use client";

import { cn } from "cn";
import { CalendarDays, MapPin } from "lucide-react";
import { useEffect, useState } from "react";
import { useMe } from "@/features/auth/session";
import { ConfirmDialog } from "@/features/profile/ConfirmDialog";
import { api } from "@/shared/api/client";
import { formatDateTime } from "@/shared/i18n/dates";
import { useLocale, useT } from "@/shared/i18n/LocaleProvider";
import {
  canReact,
  useMessageAction,
  type AnyMessage,
  type Chat,
  type Message,
  type Plan,
  type PlanChoice,
} from "./api";
import { usePersonName } from "./people";
import { CARD } from "./PollCard";

const CHOICES: PlanChoice[] = ["GOING", "MAYBE", "NO"];

// Чорабинӣ бо вақти минтақаи худи бинанда (R-176).
export function PlanCard({
  chat,
  message,
  plan,
}: {
  chat: Chat;
  message: Message;
  plan: Plan;
}) {
  const t = useT();
  const words = t.chatCards;
  const { locale } = useLocale();
  const { id: me, timeZone } = useMe();
  const nameOf = usePersonName();
  const [asking, setAsking] = useState(false);
  const starts = Date.parse(plan.startsAt);
  const [started, setStarted] = useState(() => starts <= Date.now());
  useEffect(() => {
    const timer = setInterval(() => setStarted(starts <= Date.now()), 30_000);
    return () => clearInterval(timer);
  }, [starts]);
  const answer = useMessageAction((choice: PlanChoice | null) =>
    api<AnyMessage>(`/messages/${message.id}/answer`, {
      method: "PUT",
      body: { choice },
    }),
  );
  const cancel = useMessageAction(() =>
    api<AnyMessage>(`/messages/${message.id}/cancel`, {
      method: "POST",
      body: {},
    }),
  );
  const open = !plan.canceled && !started && canReact(chat);
  return (
    <section aria-label={plan.title} className={CARD}>
      <p
        className={cn(
          "font-semibold break-words",
          plan.canceled && "line-through",
        )}
      >
        {plan.title}
      </p>
      <p className="flex items-center gap-1.5">
        <CalendarDays className="size-4 shrink-0" aria-hidden="true" />
        <time dateTime={plan.startsAt}>
          {formatDateTime(new Date(plan.startsAt), locale, timeZone)}
        </time>
      </p>
      {plan.place && (
        <p className="flex items-center gap-1.5">
          <MapPin className="size-4 shrink-0" aria-hidden="true" />
          <span className="min-w-0 break-words">{plan.place}</span>
        </p>
      )}
      {plan.canceled ? (
        <p className="font-semibold text-danger-ink">{words.canceled}</p>
      ) : (
        <div className="flex gap-1.5">
          {CHOICES.map((choice) => (
            <button
              key={choice}
              type="button"
              aria-pressed={plan.mine === choice}
              disabled={!open || answer.isPending}
              onClick={() =>
                answer.mutate(plan.mine === choice ? null : choice)
              }
              className={cn(
                "min-h-10 flex-1 rounded-xl border px-1 text-xs font-semibold",
                plan.mine === choice
                  ? "border-primary bg-primary/20"
                  : "border-line",
              )}
            >
              {words.choices[choice]} {plan.answers[choice].length || ""}
            </button>
          ))}
        </div>
      )}
      {!plan.canceled &&
        CHOICES.filter((choice) => plan.answers[choice].length > 0).map(
          (choice) => (
            <p key={choice} className="text-xs break-words text-muted">
              {words.choices[choice]}:{" "}
              {plan.answers[choice].map(nameOf).join(", ")}
            </p>
          ),
        )}
      {message.senderId === me && open && (
        <button
          type="button"
          onClick={() => setAsking(true)}
          className="min-h-9 self-start font-semibold text-danger-ink"
        >
          {words.cancelPlan}
        </button>
      )}
      {asking && (
        <ConfirmDialog
          title={words.cancelPlan}
          text={words.cancelHint}
          action={words.cancelPlan}
          danger
          pending={cancel.isPending}
          onClose={() => setAsking(false)}
          onConfirm={() =>
            cancel.mutate(undefined, { onSettled: () => setAsking(false) })
          }
        />
      )}
    </section>
  );
}
