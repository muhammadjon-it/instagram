"use client";

import { X } from "lucide-react";
import { useState } from "react";
import { useFail } from "@/features/interactions/api";
import { RowsSkeleton } from "@/features/interactions/RowsSkeleton";
import { LoadError } from "@/features/profile/LoadError";
import type { ApiError } from "@/shared/api/client";
import { useT } from "@/shared/i18n/LocaleProvider";
import { Button } from "@/shared/ui/button";
import { Field } from "@/shared/ui/input";
import { useChangeWords, useWords } from "./api";

const CODES = ["REQUIRED", "TOO_LONG", "MAX"] as const;
type Code = (typeof CODES)[number];

// Калимаҳои пинҳон (R-127). Ҳадҳоро сервер месанҷад.
export function HiddenWords() {
  const t = useT();
  const text = t.explore.content.words;
  const fail = useFail();
  const { data, error, isFetching, refetch } = useWords();
  const change = useChangeWords();
  const [value, setValue] = useState("");
  const [code, setCode] = useState<Code | null>(null);
  const onError = (failure: ApiError) => {
    const known = CODES.find((c) => c === failure.fieldErrors?.words?.code);
    if (known) setCode(known);
    else fail(failure);
  };
  if (!data)
    return error ? (
      <LoadError error={error} pending={isFetching} onRetry={() => refetch()} />
    ) : (
      <RowsSkeleton />
    );
  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-ink/75">{text.hint}</p>
      <form
        className="flex flex-col gap-3"
        onSubmit={(event) => {
          event.preventDefault();
          if (change.isPending) return;
          change.mutate(
            { add: value.split(",") },
            { onSuccess: () => setValue(""), onError },
          );
        }}
      >
        <Field
          label={text.label}
          error={code ? text[code] : undefined}
          value={value}
          autoComplete="off"
          onChange={(event) => {
            setValue(event.target.value);
            setCode(null);
          }}
        />
        <Button type="submit" className="self-start" pending={change.isPending}>
          {text.add}
        </Button>
      </form>
      {data.words.length ? (
        <ul className="flex flex-wrap gap-2">
          {data.words.map(({ id, word }) => (
            <li
              key={id}
              className="flex min-h-11 max-w-full items-center rounded-full bg-secondary pl-4 text-sm"
            >
              <span className="min-w-0 break-words">{word}</span>
              <button
                type="button"
                aria-label={text.remove(word)}
                disabled={change.isPending}
                onClick={() => change.mutate({ remove: id }, { onError })}
                className="flex size-11 shrink-0 items-center justify-center rounded-full disabled:opacity-50"
              >
                <X className="size-4" aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-muted">{text.empty}</p>
      )}
    </div>
  );
}
