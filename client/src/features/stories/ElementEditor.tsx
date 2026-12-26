"use client";

import { cn } from "cn";
import { useState } from "react";
import { useMe } from "@/features/auth/session";
import { RowsSkeleton } from "@/features/interactions/RowsSkeleton";
import { countCharacters } from "@/features/posts/captionText";
import { LoadError } from "@/features/profile/LoadError";
import { LoadMore } from "@/features/profile/LoadMore";
import { useSearch } from "@/features/search/useSearch";
import { useT } from "@/shared/i18n/LocaleProvider";
import { Avatar } from "@/shared/ui/Avatar";
import { Button } from "@/shared/ui/button";
import { Field } from "@/shared/ui/input";
import type { ElementInput } from "./api";
import { useDebounced } from "@/features/interactions/AccountPicker";
import type { Editing } from "./Composer";
import { saveElement, useComposer } from "./composerStore";
import { ExtraForm, type ExtraKind } from "./ExtraForms";

const EMOJI = "😍 😂 🔥 👏 😮 😢 ❤️ 💯".split(" ");
// Элементҳои нав болои ҳамдигар намеафтанд.
const FIRST_Y = { LINK: 0, POLL: 0.3, SLIDER: 0.65, QUESTION: 1 };
const MAX_QUESTION = 80;
const MAX_CHOICE = 24;
const MAX_LINK_TEXT = 30;

// Ҳадҳо ҳамонанд, ки сервер месанҷад (server/src/services/storyElements.js, 008-AC12).
export function ElementEditor({
  editing,
  onClose,
}: {
  editing: Editing;
  onClose: () => void;
}) {
  const t = useT();
  const words = t.stories.create;
  const { kind, key } = editing;
  const title = isExtra(kind) ? t.storyExtras.kinds[kind] : words[kind];
  return (
    <section
      aria-label={title}
      className="flex flex-col gap-4"
      onKeyDown={(event) => {
        // Esc танҳо ҳамин қисмро мебандад, на тамоми равзанаро.
        if (event.key !== "Escape") return;
        event.stopPropagation();
        event.preventDefault();
        onClose();
      }}
    >
      <h3 className="font-semibold">{title}</h3>
      {kind === "MENTION" ? (
        <People onClose={onClose} />
      ) : isExtra(kind) ? (
        <ExtraForm kind={kind} id={key} onClose={onClose} />
      ) : (
        <Form kind={kind} id={key} onClose={onClose} />
      )}
    </section>
  );
}

const isExtra = (kind: Editing["kind"]): kind is ExtraKind =>
  ["QUIZ", "COUNTDOWN", "ADD_YOURS", "TEXT"].includes(kind);

const isWeb = (value: string) => {
  try {
    return /^https?:$/.test(new URL(value).protocol);
  } catch {
    return false;
  }
};

function Form({
  kind,
  id,
  onClose,
}: {
  kind: Exclude<Editing["kind"], "MENTION" | ExtraKind>;
  id: string | null;
  onClose: () => void;
}) {
  const t = useT();
  const words = t.stories.create;
  const [old] = useState(
    () =>
      useComposer.getState().elements.find((item) => item.key === id)?.element,
  );
  const [question, setQuestion] = useState(
    (old && "question" in old && old.question) || "",
  );
  const [options, setOptions] = useState(
    old?.kind === "POLL" ? old.options : ["", ""],
  );
  const [emoji, setEmoji] = useState(
    old?.kind === "SLIDER" ? old.emoji : EMOJI[0],
  );
  const [url, setUrl] = useState(old?.kind === "LINK" ? old.url : "");
  const [text, setText] = useState((old?.kind === "LINK" && old.text) || "");
  const [checked, setChecked] = useState(false);

  const problem = (value: string, max: number, required: boolean) =>
    required && !value.trim()
      ? words.required
      : countCharacters(value.trim()) > max
        ? words.tooLong(max)
        : undefined;
  const errors = {
    question:
      kind === "LINK"
        ? undefined
        : problem(question, MAX_QUESTION, kind === "QUESTION"),
    options:
      kind === "POLL"
        ? options.map((option) => problem(option, MAX_CHOICE, true))
        : [],
    url:
      kind !== "LINK"
        ? undefined
        : !url.trim()
          ? words.required
          : isWeb(url.trim())
            ? undefined
            : words.badUrl,
    text: kind === "LINK" ? problem(text, MAX_LINK_TEXT, false) : undefined,
  };
  const shown: Partial<typeof errors> = checked ? errors : {};
  const submit = () => {
    setChecked(true);
    if (
      [errors.question, errors.url, errors.text, ...errors.options].some(
        Boolean,
      )
    )
      return;
    const place = {
      ...(old?.id && { id: old.id }),
      x: old?.x ?? 0.5,
      y: old?.y ?? FIRST_Y[kind],
    };
    const asked = question.trim() || null;
    saveElement(
      id,
      kind === "POLL"
        ? {
            ...place,
            kind,
            question: asked,
            options: options.map((option) => option.trim()),
          }
        : kind === "QUESTION"
          ? { ...place, kind, question: question.trim() }
          : kind === "SLIDER"
            ? { ...place, kind, question: asked, emoji }
            : { ...place, kind, url: url.trim(), text: text.trim() || null },
    );
    onClose();
  };
  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}
    >
      {kind !== "LINK" && (
        <Field
          autoFocus
          label={kind === "QUESTION" ? words.question : words.questionOptional}
          value={question}
          autoComplete="off"
          error={shown.question}
          onChange={(event) => setQuestion(event.target.value)}
        />
      )}
      {kind === "POLL" && (
        <>
          {options.map((option, index) => (
            <Field
              key={index}
              label={words.option(index + 1)}
              value={option}
              autoComplete="off"
              error={shown.options?.[index]}
              onChange={(event) =>
                setOptions(options.with(index, event.target.value))
              }
            />
          ))}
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
                onClick={() => setOptions(options.slice(0, -1))}
              >
                {words.removeElement}: {words.option(options.length)}
              </Button>
            )}
          </div>
        </>
      )}
      {kind === "SLIDER" && (
        <div
          role="group"
          aria-label={words.emoji}
          className="flex flex-wrap gap-1"
        >
          {EMOJI.map((one) => (
            <button
              key={one}
              type="button"
              aria-pressed={emoji === one}
              onClick={() => setEmoji(one)}
              className={cn(
                "size-11 rounded-xl text-2xl hover:bg-surface",
                emoji === one && "bg-secondary outline-2 outline-primary",
              )}
            >
              {one}
            </button>
          ))}
        </div>
      )}
      {kind === "LINK" && (
        <>
          <Field
            autoFocus
            label={words.url}
            value={url}
            inputMode="url"
            autoComplete="off"
            error={shown.url}
            onChange={(event) => setUrl(event.target.value)}
          />
          <Field
            label={words.linkText}
            value={text}
            autoComplete="off"
            error={shown.text}
            onChange={(event) => setText(event.target.value)}
          />
        </>
      )}
      <div className="flex gap-2">
        <Button type="submit" size="profile" className="flex-1">
          {words.save}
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

// @mention: танҳо ҳисоби мавҷуд аз ҷустуҷӯ (008-AC8).
function People({ onClose }: { onClose: () => void }) {
  const t = useT();
  const words = t.stories.create;
  const me = useMe();
  const [text, setText] = useState("");
  const q = useDebounced(text.trim().replace(/^@/, ""));
  const query = useSearch(q, "accounts");
  const elements = useComposer((state) => state.elements);
  const used = new Set(
    elements.map(({ element }) =>
      element.kind === "MENTION" ? element.accountId : "",
    ),
  );
  const people = query.data?.pages
    .flatMap((page) => page.accounts ?? [])
    .filter(({ id }) => id !== me.id && !used.has(id));
  return (
    <>
      <Field
        autoFocus
        label={words.person}
        value={text}
        autoComplete="off"
        onChange={(event) => setText(event.target.value)}
      />
      {q &&
        (people ? (
          people.length ? (
            <ul className="max-h-72 overflow-y-auto">
              {people.map((person) => (
                <li key={person.id}>
                  <button
                    type="button"
                    className="flex min-h-14 w-full items-center gap-3 rounded-lg px-2 text-left text-sm hover:bg-surface focus-visible:-outline-offset-2"
                    onClick={() => {
                      saveElement(null, {
                        kind: "MENTION",
                        accountId: person.id,
                        username: person.username,
                        x: 0.5,
                        y: Math.min(1, 0.1 * used.size),
                      });
                      onClose();
                    }}
                  >
                    <Avatar
                      name={person.username}
                      mediaId={person.avatarMediaId}
                    />
                    <span className="min-w-0">
                      <span className="block truncate font-semibold">
                        {person.username}
                      </span>
                      <span className="block truncate text-muted">
                        {person.displayName}
                      </span>
                    </span>
                  </button>
                </li>
              ))}
              <LoadMore query={query} />
            </ul>
          ) : (
            <p role="status" className="py-4 text-sm text-muted">
              {words.nobody}
            </p>
          )
        ) : query.error ? (
          <LoadError
            error={query.error}
            pending={query.isFetching}
            onRetry={() => query.refetch()}
          />
        ) : (
          <RowsSkeleton />
        ))}
      <Button variant="secondary" size="profile" onClick={onClose}>
        {t.stories.viewer.cancel}
      </Button>
    </>
  );
}
