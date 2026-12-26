"use client";

import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { languageOf } from "@/features/posts/Translation";
import { ConfirmDialog } from "@/features/profile/ConfirmDialog";
import { api, type ApiError } from "@/shared/api/client";
import { useLocale, useT } from "@/shared/i18n/LocaleProvider";
import type { Message } from "./api";

// Розигӣ танҳо як бор пурсида мешавад ва дар ҳамин браузер мемонад (013-AC11).
const KEY = "ig_translate_messages";
const agreed = () => {
  try {
    return localStorage.getItem(KEY) === "yes";
  } catch {
    return false;
  }
};
const agree = () => {
  try {
    localStorage.setItem(KEY, "yes");
  } catch {
    // Анбор баста аст: дафъаи дигар боз пурсида мешавад.
  }
};

// Тарҷумаи як паём: амал барои меню ва матн барои зери паём.
export function useTranslation({ id, body, content }: Message) {
  const t = useT();
  const { locale } = useLocale();
  const [asking, setAsking] = useState(false);
  const [shown, setShown] = useState(false);
  const translate = useMutation<{ text: string }, ApiError, string>({
    mutationFn: () =>
      api(`/messages/${id}/translation`, {
        method: "POST",
        body: { language: locale },
      }),
  });
  const from = content === "TEXT" && body ? languageOf(body) : null;
  // Матн таҳрир ё забони интерфейс иваз шуд: тарҷумаи пешина дигар дуруст нест.
  const key = `${locale}|${body}`;
  const fresh = translate.variables === key;
  const text = fresh ? translate.data?.text : undefined;
  const run = () => {
    setShown(true);
    if (!text) translate.mutate(key);
  };
  return {
    start:
      from && from !== locale && !(shown && text)
        ? () => (agreed() ? run() : setAsking(true))
        : null,
    view: (
      <>
        {shown && fresh && (
          <div className="max-w-full px-1 pt-1 text-sm">
            {translate.isPending && (
              <p role="status" className="text-xs text-muted">
                {t.chatExtras.translating}
              </p>
            )}
            {translate.isError && (
              <p role="alert" className="text-xs text-danger-ink">
                {t.chatExtras.noTranslation}
              </p>
            )}
            {text && (
              <>
                <p
                  lang={locale}
                  data-translation
                  className="break-words whitespace-pre-line"
                >
                  {text}
                </p>
                <button
                  type="button"
                  className="min-h-7 text-xs font-semibold text-muted"
                  onClick={() => setShown(false)}
                >
                  {t.chatExtras.original}
                </button>
              </>
            )}
          </div>
        )}
        {asking && (
          <ConfirmDialog
            title={t.chatExtras.consentTitle}
            text={t.chatExtras.consentHint}
            action={t.chatExtras.consent}
            pending={false}
            onClose={() => setAsking(false)}
            onConfirm={() => {
              agree();
              setAsking(false);
              run();
            }}
          />
        )}
      </>
    ),
  };
}
