"use client";

import { ArrowLeft, Send } from "lucide-react";
import { useState } from "react";
import { useT } from "@/shared/i18n/LocaleProvider";
import { Button } from "@/shared/ui/button";
import { MAX_CAPTION, useSendInstant } from "./api";
import { AudiencePicker, type AudienceState } from "./AudiencePicker";
import type { Photo } from "./photo";
import { IconButton, PHOTO, ScreenHeader } from "./Screen";

// Матн болои акс. Қабулкунандагон аллакай дар камера интихоб шудаанд, ин ҷо онҳоро иваз кардан мумкин аст (013-AC15).
export function SendScreen({
  photo,
  audience,
  onAgain,
  onSent,
}: {
  photo: Photo;
  audience: AudienceState;
  onAgain: () => void;
  onSent: (count: number) => void;
}) {
  const t = useT();
  const send = useSendInstant();
  const [caption, setCaption] = useState("");
  const { total, friends, close, data, error, refetch } = audience;

  return (
    <form
      className="flex min-h-0 flex-1 flex-col"
      onSubmit={(event) => {
        event.preventDefault();
        if (total && !send.isPending)
          send.mutate(
            {
              photo: photo.file,
              caption: caption.trim(),
              listId: audience.list?.id,
              friends,
              close,
            },
            { onSuccess: ({ sentTo }) => onSent(sentTo) },
          );
      }}
    >
      <ScreenHeader title={t.instants.new}>
        <IconButton
          aria-label={t.instants.again}
          disabled={send.isPending}
          onClick={onAgain}
        >
          <ArrowLeft className="size-6" aria-hidden="true" />
        </IconButton>
      </ScreenHeader>
      <div className="flex min-h-0 flex-1 items-center justify-center">
        <div className={PHOTO}>
          <img
            src={photo.url}
            alt={t.instants.photo}
            className="absolute inset-0 size-full object-cover"
          />
          <input
            value={caption}
            maxLength={MAX_CAPTION}
            disabled={send.isPending}
            aria-label={t.instants.caption}
            placeholder={t.instants.caption}
            onChange={(event) => setCaption(event.target.value)}
            className="absolute inset-x-6 top-1/2 h-12 -translate-y-1/2 rounded-2xl bg-black/50 px-4 text-center text-base font-semibold text-white outline-none placeholder:text-white/80 focus-visible:outline-2 focus-visible:outline-white"
          />
        </div>
      </div>
      <footer className="flex shrink-0 flex-col items-center gap-4 px-4 pt-3 pb-5">
        {error && !data ? (
          <p role="alert" className="text-center">
            {t.errors.apiUnavailable}{" "}
            <button
              type="button"
              onClick={() => refetch()}
              className="min-h-11 font-semibold underline"
            >
              {t.common.retry}
            </button>
          </p>
        ) : (
          data &&
          !total &&
          !audience.list &&
          audience.mode !== "custom" && (
            <p role="status" className="text-center text-muted">
              {t.instants.nobody[audience.mode]}
            </p>
          )
        )}
        <Button
          type="submit"
          size="profile"
          className="w-full"
          disabled={!total}
          pending={send.isPending}
        >
          <Send className="size-4" aria-hidden="true" />
          {send.isPending ? t.instants.sending : t.instants.send(total)}
        </Button>
        <AudiencePicker audience={audience} disabled={send.isPending} />
        <p className="text-center text-xs text-muted">{t.instants.hint}</p>
      </footer>
    </form>
  );
}
