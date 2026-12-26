"use client";

import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { api, type ApiError } from "@/shared/api/client";
import { useLocale, useT } from "@/shared/i18n/LocaleProvider";

// Ҳамон қоидаи сервер (translation.js): забон аз рӯйи ҳарфҳо, бе фиристодани матн.
export function languageOf(text: string) {
  if (/[ӣӯқғҳҷ]/i.test(text)) return "tg";
  if (/[а-яё]/i.test(text)) return "ru";
  return /[a-z]/i.test(text) ? "en" : null;
}

// «Дидани тарҷума» (017-AC16, 017-AC17): бе пахш чизе ба хизмати беруна намеравад.
export function Translation({
  postId,
  text,
}: {
  postId: string;
  text: string;
}) {
  const t = useT();
  const { locale } = useLocale();
  const [shown, setShown] = useState(false);
  const translate = useMutation<{ text: string }, ApiError>({
    mutationFn: () =>
      api(`/posts/${postId}/translation`, {
        method: "POST",
        body: { language: locale },
      }),
    onSuccess: () => setShown(true),
  });
  const from = languageOf(text);
  if (!from || from === locale) return null;
  return (
    <div className="pt-1">
      {shown && translate.data && (
        <p lang={locale} className="break-words whitespace-pre-line">
          {translate.data.text}
        </p>
      )}
      <button
        type="button"
        disabled={translate.isPending}
        className="min-h-7 text-xs font-semibold text-muted disabled:opacity-50"
        onClick={() => {
          if (shown) return setShown(false);
          if (translate.data) return setShown(true);
          translate.mutate();
        }}
      >
        {shown ? t.extras.original : t.extras.translate}
      </button>
      {translate.isError && (
        <p role="alert" className="text-xs text-muted">
          {t.extras.noTranslation}
        </p>
      )}
    </div>
  );
}
