"use client";

import { cn } from "cn";
import { useId, useState, type ReactNode } from "react";
import { useMe } from "@/features/auth/session";
import { fromZonedInput, toZonedInput } from "@/shared/i18n/zoned";
import { countCharacters } from "@/features/posts/captionText";
import { useT } from "@/shared/i18n/LocaleProvider";
import { Button } from "@/shared/ui/button";
import { Field, Input } from "@/shared/ui/input";
import type { ElementInput } from "./api";
import { saveElement, useComposer } from "./composerStore";
import { ColorRow, FONTS, StoryText, type Font } from "./TextStyle";

export type ExtraKind = "QUIZ" | "COUNTDOWN" | "ADD_YOURS" | "TEXT";
type Of<K> = Extract<ElementInput, { kind: K }>;
type Props = { id: string | null; onClose: () => void };

const MAX_QUESTION = 80;
const MAX_CHOICE = 24;
const MAX_NAME = 40;
const MAX_TEXT = 200;

function useOld<K extends ExtraKind>(id: string | null, kind: K) {
  const [old] = useState(() => {
    const element = useComposer
      .getState()
      .elements.find((item) => item.key === id)?.element;
    return element?.kind === kind ? (element as Of<K>) : undefined;
  });
  return old;
}
function useProblem() {
  const words = useT().stories.create;
  return (value: string, max: number) =>
    !value.trim()
      ? words.required
      : countCharacters(value.trim()) > max
        ? words.tooLong(max)
        : undefined;
}

export function ExtraForm({ kind, ...props }: Props & { kind: ExtraKind }) {
  switch (kind) {
    case "QUIZ":
      return <QuizForm {...props} />;
    case "COUNTDOWN":
      return <CountdownForm {...props} />;
    case "ADD_YOURS":
      return <PromptForm {...props} />;
    case "TEXT":
      return <TextForm {...props} />;
  }
}

function Shell({
  onSubmit,
  onClose,
  children,
}: {
  onSubmit: () => void;
  onClose: () => void;
  children: ReactNode;
}) {
  const t = useT();
  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit();
      }}
    >
      {children}
      <div className="flex gap-2">
        <Button type="submit" size="profile" className="flex-1">
          {t.stories.create.save}
        </Button>
        <Button
          size="profile"
          variant="secondary"
          className="flex-1"
          onClick={onClose}
        >
          {t.stories.viewer.cancel}
        </Button>
      </div>
    </form>
  );
}

function QuizForm({ id, onClose }: Props) {
  const t = useT();
  const words = t.stories.create;
  const old = useOld(id, "QUIZ");
  const problem = useProblem();
  const [question, setQuestion] = useState(old?.question ?? "");
  const [options, setOptions] = useState(old?.options ?? ["", ""]);
  const [correct, setCorrect] = useState(old?.correct ?? 0);
  const [checked, setChecked] = useState(false);
  const errors = [
    problem(question, MAX_QUESTION),
    ...options.map((option) => problem(option, MAX_CHOICE)),
  ];
  const submit = () => {
    setChecked(true);
    if (errors.some(Boolean)) return;
    saveElement(id, {
      kind: "QUIZ",
      ...(old?.id && { id: old.id }),
      x: old?.x ?? 0.5,
      y: old?.y ?? 0.3,
      question: question.trim(),
      options: options.map((option) => option.trim()),
      correct,
    });
    onClose();
  };
  return (
    <Shell onSubmit={submit} onClose={onClose}>
      <Field
        autoFocus
        label={words.question}
        value={question}
        autoComplete="off"
        error={checked ? errors[0] : undefined}
        onChange={(event) => setQuestion(event.target.value)}
      />
      <fieldset className="flex flex-col gap-3">
        <legend className="pb-2 text-sm text-muted">
          {t.storyExtras.correct}
        </legend>
        {options.map((option, index) => (
          <div key={index} className="flex items-center gap-2">
            <input
              type="radio"
              name="correct"
              checked={correct === index}
              aria-label={t.storyExtras.correctOption(index + 1)}
              className="size-5 shrink-0 accent-primary"
              onChange={() => setCorrect(index)}
            />
            <div className="min-w-0 flex-1">
              <Field
                label={words.option(index + 1)}
                value={option}
                autoComplete="off"
                error={checked ? errors[index + 1] : undefined}
                onChange={(event) =>
                  setOptions(options.with(index, event.target.value))
                }
              />
            </div>
          </div>
        ))}
      </fieldset>
      <div className="flex flex-wrap gap-2">
        {options.length < 4 && (
          <Button
            variant="outline"
            onClick={() => setOptions([...options, ""])}
          >
            {words.addOption}
          </Button>
        )}
        {options.length > 2 && (
          <Button
            variant="ghost"
            onClick={() => {
              setOptions(options.slice(0, -1));
              setCorrect(Math.min(correct, options.length - 2));
            }}
          >
            {words.removeElement}: {words.option(options.length)}
          </Button>
        )}
      </div>
    </Shell>
  );
}

function CountdownForm({ id, onClose }: Props) {
  const t = useT();
  const words = t.storyExtras;
  const { timeZone } = useMe();
  const old = useOld(id, "COUNTDOWN");
  const problem = useProblem();
  const inputId = useId();
  const [name, setName] = useState(old?.name ?? "");
  const [time, setTime] = useState(() =>
    old ? toZonedInput(new Date(old.endsAt), timeZone) : "",
  );
  const [checked, setChecked] = useState(false);
  const [late, setLate] = useState(false);
  const submit = () => {
    const endsAt = fromZonedInput(time, timeZone);
    const past = !endsAt || endsAt.getTime() <= Date.now();
    setChecked(true);
    setLate(past);
    if (problem(name, MAX_NAME) || past) return;
    saveElement(id, {
      kind: "COUNTDOWN",
      ...(old?.id && { id: old.id }),
      x: old?.x ?? 0.5,
      y: old?.y ?? 0.4,
      name: name.trim(),
      endsAt: endsAt.toISOString(),
    });
    onClose();
  };
  return (
    <Shell onSubmit={submit} onClose={onClose}>
      <Field
        autoFocus
        label={words.name}
        value={name}
        autoComplete="off"
        error={checked ? problem(name, MAX_NAME) : undefined}
        onChange={(event) => setName(event.target.value)}
      />
      <label htmlFor={inputId} className="text-sm">
        {words.endsAt}
      </label>
      <Input
        id={inputId}
        type="datetime-local"
        value={time}
        aria-invalid={late}
        aria-describedby={late ? `${inputId}-error` : undefined}
        onChange={(event) => {
          setTime(event.target.value);
          setLate(false);
        }}
      />
      {late && (
        <p
          id={`${inputId}-error`}
          role="alert"
          className="text-sm text-danger-ink"
        >
          {words.pastTime}
        </p>
      )}
    </Shell>
  );
}

function PromptForm({ id, onClose }: Props) {
  const t = useT();
  const old = useOld(id, "ADD_YOURS");
  const problem = useProblem();
  const [prompt, setPrompt] = useState(old?.prompt ?? "");
  const [checked, setChecked] = useState(false);
  return (
    <Shell
      onClose={onClose}
      onSubmit={() => {
        setChecked(true);
        if (problem(prompt, MAX_QUESTION)) return;
        saveElement(id, {
          kind: "ADD_YOURS",
          x: old?.x ?? 0.5,
          y: old?.y ?? 0.5,
          prompt: prompt.trim(),
        });
        onClose();
      }}
    >
      <Field
        autoFocus
        label={t.storyExtras.prompt}
        value={prompt}
        autoComplete="off"
        error={checked ? problem(prompt, MAX_QUESTION) : undefined}
        onChange={(event) => setPrompt(event.target.value)}
      />
    </Shell>
  );
}

function TextForm({ id, onClose }: Props) {
  const t = useT();
  const words = t.storyExtras;
  const old = useOld(id, "TEXT");
  const problem = useProblem();
  const areaId = useId();
  const [text, setText] = useState(old?.text ?? "");
  const [font, setFont] = useState<Font>(old?.font ?? "classic");
  const [color, setColor] = useState(old?.color ?? "#ffffff");
  const [background, setBackground] = useState(old?.background ?? null);
  const [size, setSize] = useState(old?.size ?? 1);
  const [checked, setChecked] = useState(false);
  const error = checked ? problem(text, MAX_TEXT) : undefined;
  const element: Of<"TEXT"> = {
    kind: "TEXT",
    ...(old?.id && { id: old.id }),
    x: old?.x ?? 0.5,
    y: old?.y ?? 0.2,
    text: text.trim(),
    font,
    color,
    background,
    size,
  };
  return (
    <Shell
      onClose={onClose}
      onSubmit={() => {
        setChecked(true);
        if (problem(text, MAX_TEXT)) return;
        saveElement(id, element);
        onClose();
      }}
    >
      <label htmlFor={areaId} className="text-sm">
        {words.text}
      </label>
      <textarea
        id={areaId}
        autoFocus
        rows={3}
        value={text}
        aria-invalid={Boolean(error)}
        className="rounded-field border border-line bg-bg px-4 py-2 text-base"
        onChange={(event) => setText(event.target.value)}
      />
      {error && (
        <p role="alert" className="text-sm text-danger-ink">
          {error}
        </p>
      )}
      <div
        role="group"
        aria-label={words.font}
        className="flex flex-wrap gap-2"
      >
        {(Object.keys(FONTS) as Font[]).map((one) => (
          <button
            key={one}
            type="button"
            aria-pressed={font === one}
            onClick={() => setFont(one)}
            className={cn(
              "min-h-9 rounded-full bg-secondary px-3 text-sm",
              FONTS[one],
              font === one && "outline-2 outline-primary",
            )}
          >
            {words.fonts[one]}
          </button>
        ))}
      </div>
      <p className="text-sm">{words.color}</p>
      <ColorRow
        label={words.color}
        value={color}
        onChange={(next) => next && setColor(next)}
      />
      <p className="text-sm">{words.background}</p>
      <ColorRow
        label={words.background}
        value={background}
        none={words.noBackground}
        onChange={setBackground}
      />
      <label className="flex items-center gap-3 text-sm">
        {words.size}
        <input
          type="range"
          min={0.5}
          max={3}
          step={0.1}
          value={size}
          className="h-11 flex-1"
          onChange={(event) => setSize(Number(event.target.value))}
        />
      </label>
      {text.trim() && (
        <div
          aria-hidden="true"
          className="@container-size flex h-32 items-center justify-center overflow-hidden rounded-lg bg-[#3a4150]"
        >
          <StoryText element={element} />
        </div>
      )}
    </Shell>
  );
}
