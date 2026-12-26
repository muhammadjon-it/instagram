"use client";

import { ChartNoAxesColumn, CalendarPlus, Plus, X } from "lucide-react";
import { useRef, useState, type ReactNode } from "react";
import { useMe } from "@/features/auth/session";
import { Toggle } from "@/features/profile/Toggle";
import { api } from "@/shared/api/client";
import { useT } from "@/shared/i18n/LocaleProvider";
import { fromZonedInput, zoneName } from "@/shared/i18n/zoned";
import { Button } from "@/shared/ui/button";
import { Dialog, DialogContent } from "@/shared/ui/dialog";
import { Input } from "@/shared/ui/input";
import { Menu, MenuContent, MenuItem, MenuTrigger } from "@/shared/ui/menu";
import { useMessageAction, type AnyMessage } from "./api";

// Калид то фиристодани муваффақ ҳамон мемонад: такрор паёми дуюм намесозад.
function useSendCard(chatId: string, onDone: () => void) {
  const key = useRef<string>(undefined);
  const send = useMessageAction((card: Record<string, unknown>) =>
    api<AnyMessage>("/messages", {
      method: "POST",
      body: {
        conversationId: chatId,
        clientMessageId: (key.current ??= crypto.randomUUID()),
        ...card,
      },
    }),
  );
  return {
    pending: send.isPending,
    run: (card: Record<string, unknown>) =>
      send.mutate(card, { onSuccess: onDone }),
  };
}

export function AddCard({ chatId }: { chatId: string }) {
  const words = useT().chatCards;
  const [dialog, setDialog] = useState<"poll" | "plan" | null>(null);
  const props = { chatId, onClose: () => setDialog(null) };
  return (
    <>
      <Menu modal={false}>
        <MenuTrigger asChild>
          <Button variant="ghost" size="icon" aria-label={words.add}>
            <Plus aria-hidden="true" />
          </Button>
        </MenuTrigger>
        <MenuContent align="end" side="top">
          <MenuItem onSelect={() => setDialog("poll")}>
            <ChartNoAxesColumn className="size-5" aria-hidden="true" />
            {words.newPoll}
          </MenuItem>
          <MenuItem onSelect={() => setDialog("plan")}>
            <CalendarPlus className="size-5" aria-hidden="true" />
            {words.newPlan}
          </MenuItem>
        </MenuContent>
      </Menu>
      {dialog === "poll" && <PollDialog {...props} />}
      {dialog === "plan" && <PlanDialog {...props} />}
    </>
  );
}

function CardForm({
  title,
  error,
  pending,
  onClose,
  onSubmit,
  children,
}: {
  title: string;
  error: string | null;
  pending: boolean;
  onClose: () => void;
  onSubmit: () => void;
  children: ReactNode;
}) {
  const words = useT().chatCards;
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent title={title} className="md:w-[420px]">
        <form
          className="flex max-h-[80dvh] flex-col gap-3 overflow-y-auto p-5 text-sm"
          onSubmit={(event) => {
            event.preventDefault();
            // Равзана дар дохили форми чат аст: паёми матнӣ набояд равад.
            event.stopPropagation();
            onSubmit();
          }}
        >
          {children}
          {error && (
            <p role="alert" className="text-danger-ink">
              {error}
            </p>
          )}
          <Button type="submit" size="profile" pending={pending}>
            {words.send}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function PollDialog({
  chatId,
  onClose,
}: {
  chatId: string;
  onClose: () => void;
}) {
  const words = useT().chatCards;
  const send = useSendCard(chatId, onClose);
  const [question, setQuestion] = useState("");
  const [options, setOptions] = useState(["", ""]);
  const [multiple, setMultiple] = useState(false);
  const [wrong, setWrong] = useState(false);
  const filled = options.map((one) => one.trim()).filter(Boolean);
  const valid =
    question.trim() !== "" &&
    filled.length >= 2 &&
    new Set(filled).size === filled.length;
  return (
    <CardForm
      title={words.newPoll}
      error={wrong && !valid ? words.fillPoll : null}
      pending={send.pending}
      onClose={onClose}
      onSubmit={() => {
        setWrong(true);
        if (valid) send.run({ poll: { question, options: filled, multiple } });
      }}
    >
      <Input
        value={question}
        maxLength={200}
        aria-label={words.question}
        placeholder={words.question}
        onChange={(event) => setQuestion(event.target.value)}
      />
      {options.map((option, index) => (
        <div key={index} className="flex items-center gap-1">
          <Input
            value={option}
            maxLength={100}
            aria-label={words.option(index + 1)}
            placeholder={words.option(index + 1)}
            onChange={(event) =>
              setOptions(options.with(index, event.target.value))
            }
          />
          {options.length > 2 && (
            <Button
              variant="ghost"
              size="icon"
              aria-label={words.removeOption(index + 1)}
              onClick={() => setOptions(options.toSpliced(index, 1))}
            >
              <X aria-hidden="true" />
            </Button>
          )}
        </div>
      ))}
      {options.length < 10 && (
        <Button variant="ghost" onClick={() => setOptions([...options, ""])}>
          {words.addOption}
        </Button>
      )}
      <Toggle
        label={words.multiple}
        checked={multiple}
        onChange={setMultiple}
      />
    </CardForm>
  );
}

function PlanDialog({
  chatId,
  onClose,
}: {
  chatId: string;
  onClose: () => void;
}) {
  const t = useT();
  const words = t.chatCards;
  const { timeZone } = useMe();
  const send = useSendCard(chatId, onClose);
  const [title, setTitle] = useState("");
  const [place, setPlace] = useState("");
  const [time, setTime] = useState("");
  const [wrong, setWrong] = useState(false);
  return (
    <CardForm
      title={words.newPlan}
      error={wrong ? words.fillPlan : null}
      pending={send.pending}
      onClose={onClose}
      onSubmit={() => {
        const at = time ? fromZonedInput(time, timeZone) : null;
        const valid = title.trim() !== "" && at !== null && at > new Date();
        setWrong(!valid);
        if (valid)
          send.run({
            plan: { title, place: place.trim(), startsAt: at.toISOString() },
          });
      }}
    >
      <Input
        value={title}
        maxLength={100}
        aria-label={words.title}
        placeholder={words.title}
        onChange={(event) => setTitle(event.target.value)}
      />
      <Input
        value={place}
        maxLength={100}
        aria-label={words.place}
        placeholder={words.place}
        onChange={(event) => setPlace(event.target.value)}
      />
      <Input
        type="datetime-local"
        value={time}
        aria-label={words.startsAt}
        onChange={(event) => setTime(event.target.value)}
      />
      <p className="text-xs text-muted">{t.options.zone(zoneName(timeZone))}</p>
    </CardForm>
  );
}
