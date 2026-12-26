"use client";

import { SwitchCamera } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { ListChoices } from "@/features/lists/ListChoices";
import { useT } from "@/shared/i18n/LocaleProvider";
import { Button } from "@/shared/ui/button";
import { Dialog, DialogContent } from "@/shared/ui/dialog";
import { showToast } from "@/shared/ui/toast";
import {
  MAX_CAPTION,
  useSendInstant,
  useUndoInstant,
  type Audience,
} from "./api";

type Problem = "noCamera" | "denied" | "unsupported";
const problemOf = (error: DOMException): Problem =>
  error.name === "NotAllowedError" || error.name === "SecurityError"
    ? "denied"
    : error.name === "NotFoundError" || error.name === "OverconstrainedError"
      ? "noCamera"
      : "unsupported";

const FRAME =
  "relative aspect-3/4 w-full max-h-[52dvh] overflow-hidden rounded-2xl bg-black";

// Камера → акс → матн ва аудитория → фиристодан → Undo. Галерея нест (013-AC15).
export function InstantCamera({ onClose }: { onClose: () => void }) {
  const t = useT();
  const [photo, setPhoto] = useState<{ file: File; url: string } | null>(null);
  const [caption, setCaption] = useState("");
  const [audience, setAudience] = useState<Audience>("FRIENDS");
  const [listId, setListId] = useState<string | null>(null);
  const [sent, setSent] = useState<{ id: string; sentTo: number } | null>(null);
  const send = useSendInstant();
  const undo = useUndoInstant();
  const url = photo?.url;
  useEffect(
    () => () => {
      if (url) URL.revokeObjectURL(url);
    },
    [url],
  );
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent title={t.instants.new} className="md:w-[420px]">
        <div className="flex flex-col gap-4 p-4 text-sm">
          {sent ? (
            <>
              <p role="status" className="py-4 text-center font-semibold">
                {t.instants.sent(sent.sentTo)}
              </p>
              <Button
                size="profile"
                variant="secondary"
                pending={undo.isPending}
                onClick={() =>
                  undo.mutate(sent.id, {
                    onSuccess({ undone }) {
                      showToast(t.instants.undone(undone));
                      onClose();
                    },
                  })
                }
              >
                {t.instants.undo}
              </Button>
              <Button size="profile" onClick={onClose}>
                {t.common.close}
              </Button>
            </>
          ) : !photo ? (
            <Camera onPhoto={setPhoto} />
          ) : (
            <form
              className="flex flex-col gap-4"
              onSubmit={(event) => {
                event.preventDefault();
                if (send.isPending) return;
                send.mutate(
                  {
                    photo: photo.file,
                    caption: caption.trim(),
                    audience,
                    listId,
                  },
                  { onSuccess: setSent },
                );
              }}
            >
              <div className={FRAME}>
                <img
                  src={photo.url}
                  alt={t.instants.photo}
                  className="size-full object-cover"
                />
              </div>
              <fieldset
                disabled={send.isPending}
                className="flex flex-col gap-3"
              >
                <input
                  value={caption}
                  maxLength={MAX_CAPTION}
                  aria-label={t.instants.caption}
                  placeholder={t.instants.caption}
                  onChange={(event) => setCaption(event.target.value)}
                  className="h-11 w-full rounded-xl border border-line bg-transparent px-3 text-base md:text-sm"
                />
                <div role="radiogroup" aria-label={t.instants.audience}>
                  {(
                    [
                      ["FRIENDS", t.instants.friends],
                      ["CLOSE_FRIENDS", t.instants.close],
                    ] as const
                  ).map(([value, label]) => (
                    <label
                      key={value}
                      className="flex min-h-11 cursor-pointer items-center gap-3"
                    >
                      <input
                        type="radio"
                        name="instant-audience"
                        checked={audience === value}
                        onChange={() => {
                          setAudience(value);
                          setListId(null);
                        }}
                        className="size-5 accent-primary"
                      />
                      {label}
                    </label>
                  ))}
                  <ListChoices
                    name="instant-audience"
                    value={listId}
                    onChoose={(id) => {
                      setAudience("LIST");
                      setListId(id);
                    }}
                  />
                </div>
              </fieldset>
              <div className="flex gap-2 *:flex-1">
                <Button
                  size="profile"
                  variant="secondary"
                  disabled={send.isPending}
                  onClick={() => setPhoto(null)}
                >
                  {t.instants.again}
                </Button>
                <Button type="submit" size="profile" pending={send.isPending}>
                  {send.isPending ? t.instants.sending : t.instants.send}
                </Button>
              </div>
            </form>
          )}
          {!sent && (
            <p className="text-center text-xs text-muted">{t.instants.hint}</p>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

function Camera({
  onPhoto,
}: {
  onPhoto: (photo: { file: File; url: string }) => void;
}) {
  const t = useT();
  const video = useRef<HTMLVideoElement>(null);
  const [problem, setProblem] = useState<Problem | null>(null);
  const [ready, setReady] = useState(false);
  const [facing, setFacing] = useState<"user" | "environment">("user");
  const [several, setSeveral] = useState(false);
  const [turn, setTurn] = useState(0);

  // Камера танҳо то гирифтани акс кушода аст.
  useEffect(() => {
    let left = false;
    let stream: MediaStream | undefined;
    const release = () => stream?.getTracks().forEach((track) => track.stop());
    async function start() {
      if (!navigator.mediaDevices) return setProblem("unsupported");
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: facing, width: { ideal: 1280 } },
        });
      } catch (error) {
        if (!left) setProblem(problemOf(error as DOMException));
        return;
      }
      if (left || !video.current) return release();
      video.current.srcObject = stream;
      const devices = await navigator.mediaDevices
        .enumerateDevices()
        .catch(() => []);
      if (!left)
        setSeveral(
          devices.filter(({ kind }) => kind === "videoinput").length > 1,
        );
    }
    start();
    return () => {
      left = true;
      release();
    };
  }, [facing, turn]);

  function take() {
    const element = video.current;
    if (!element?.videoWidth) return;
    const canvas = document.createElement("canvas");
    canvas.width = element.videoWidth;
    canvas.height = element.videoHeight;
    canvas.getContext("2d")!.drawImage(element, 0, 0);
    canvas.toBlob(
      (blob) => {
        if (!blob) return setProblem("unsupported");
        onPhoto({
          file: new File([blob], "instant.jpg", { type: "image/jpeg" }),
          url: URL.createObjectURL(blob),
        });
      },
      "image/jpeg",
      0.9,
    );
  }

  if (problem)
    return (
      <div className="flex flex-col items-center gap-4 py-8 text-center">
        <p role="alert">{t.instants[problem]}</p>
        <Button
          variant="secondary"
          size="profile"
          onClick={() => {
            setProblem(null);
            setReady(false);
            setTurn(turn + 1);
          }}
        >
          {t.common.retry}
        </Button>
      </div>
    );
  return (
    <>
      <div className={FRAME}>
        <video
          ref={video}
          autoPlay
          muted
          playsInline
          aria-label={t.instants.camera}
          onLoadedData={() => setReady(true)}
          className="size-full object-cover"
        />
        {!ready && (
          <p
            role="status"
            className="absolute inset-0 flex items-center justify-center text-white"
          >
            {t.instants.opening}
          </p>
        )}
      </div>
      <div className="flex gap-2">
        <Button
          size="profile"
          className="flex-1"
          disabled={!ready}
          onClick={take}
        >
          {t.instants.take}
        </Button>
        {several && (
          <Button
            variant="secondary"
            size="icon"
            aria-label={t.instants.flip}
            onClick={() => {
              setReady(false);
              setFacing(facing === "user" ? "environment" : "user");
            }}
          >
            <SwitchCamera aria-hidden="true" />
          </Button>
        )}
      </div>
    </>
  );
}
