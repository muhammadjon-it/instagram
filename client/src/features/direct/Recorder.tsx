"use client";

import { Square, Trash2, X } from "lucide-react";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import { useT } from "@/shared/i18n/LocaleProvider";
import { Button } from "@/shared/ui/button";
import type { Voice } from "./outbox";
import { clock, VoicePlayer } from "./VoicePlayer";

const LIMIT = 60_000; // сония 60: сабт худаш меистад (009-AC20)
const TYPES = [
  "audio/webm;codecs=opus",
  "audio/ogg;codecs=opus",
  "audio/mp4",
  "audio/webm",
];
type Problem = "noMic" | "denied" | "unsupported" | "short";

const problemOf = (error: DOMException): Problem =>
  error.name === "NotAllowedError" || error.name === "SecurityError"
    ? "denied"
    : error.name === "NotFoundError"
      ? "noMic"
      : "unsupported";

// Сабт → шунидан → фиристодан. Микрофон танҳо ҳангоми сабт кушода аст.
export function Recorder({
  onSend,
  onClose,
}: {
  onSend: (voice: Voice) => void;
  onClose: () => void;
}) {
  const t = useT();
  const [problem, setProblem] = useState<Problem | null>(null);
  const [started, setStarted] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [voice, setVoice] = useState<Voice | null>(null);
  const stop = useRef(() => {});
  const sent = useRef(false);
  const finish = useEffectEvent((blob: Blob, durationMs: number) => {
    if (durationMs < 500) return setProblem("short");
    setVoice({ blob, durationMs, url: URL.createObjectURL(blob) });
  });

  useEffect(() => {
    let left = false;
    let stream: MediaStream | undefined;
    let recorder: MediaRecorder | undefined;
    let timer: ReturnType<typeof setInterval>;
    const release = () => {
      clearInterval(timer);
      stream?.getTracks().forEach((track) => track.stop());
    };
    async function start() {
      const type =
        typeof MediaRecorder === "undefined"
          ? undefined
          : TYPES.find((one) => MediaRecorder.isTypeSupported(one));
      if (!navigator.mediaDevices || !type) return setProblem("unsupported");
      try {
        stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      } catch (error) {
        if (!left) setProblem(problemOf(error as DOMException));
        return;
      }
      if (left) return release();
      const parts: Blob[] = [];
      let begin = 0;
      let length = 0;
      recorder = new MediaRecorder(stream, { mimeType: type });
      recorder.ondataavailable = ({ data }) => parts.push(data);
      recorder.onstop = () => {
        release();
        if (!left)
          finish(new Blob(parts, { type: type.split(";")[0] }), length);
      };
      const end = () => {
        if (recorder?.state !== "recording") return;
        length = Math.round(Math.min(LIMIT, performance.now() - begin));
        clearInterval(timer);
        recorder.stop();
      };
      stop.current = end;
      recorder.start();
      begin = performance.now();
      setStarted(true);
      timer = setInterval(() => {
        const now = performance.now() - begin;
        setElapsed(Math.min(LIMIT, now));
        // Каме пештар: кодек метавонад чанд миллисония зиёд нависад, сервер бошад 60 сонияро месанҷад.
        if (now >= LIMIT - 250) end();
      }, 100);
    }
    start();
    return () => {
      left = true;
      release();
      if (recorder?.state === "recording") recorder.stop();
    };
  }, []);
  const url = voice?.url;
  useEffect(
    () => () => {
      if (url && !sent.current) URL.revokeObjectURL(url);
    },
    [url],
  );

  return (
    <div className="shrink-0 px-3 pt-1 pb-3 md:px-4 md:pb-4">
      {problem ? (
        <div className="flex items-center gap-2 rounded-[22px] border border-line pl-4 text-sm">
          <p role="alert" className="flex-1 py-3">
            {t.direct.voice[problem]}
          </p>
          <Button
            variant="ghost"
            size="icon"
            aria-label={t.common.close}
            onClick={onClose}
          >
            <X className="size-5" aria-hidden="true" />
          </Button>
        </div>
      ) : (
        <div className="flex items-center gap-1">
          <Button
            variant="ghost"
            size="icon"
            aria-label={t.direct.voice.cancel}
            onClick={onClose}
          >
            <Trash2 aria-hidden="true" />
          </Button>
          {voice ? (
            <>
              <div className="flex min-w-0 flex-1">
                <VoicePlayer
                  src={voice.url}
                  durationMs={voice.durationMs}
                  own
                  className="w-full rounded-[22px]"
                />
              </div>
              <button
                type="button"
                autoFocus
                className="h-11 shrink-0 px-3 text-sm font-semibold text-link"
                onClick={() => {
                  sent.current = true;
                  onSend(voice);
                }}
              >
                {t.direct.submit}
              </button>
            </>
          ) : (
            <div className="relative flex h-11 flex-1 items-center gap-3 overflow-hidden rounded-[22px] bg-primary pr-4 pl-1 text-white">
              <span
                aria-hidden="true"
                className="absolute inset-y-0 left-0 bg-white/20"
                style={{ width: `${(elapsed / LIMIT) * 100}%` }}
              />
              <button
                type="button"
                autoFocus
                disabled={!started}
                aria-label={t.direct.voice.stop}
                onClick={() => stop.current()}
                className="relative flex size-11 items-center justify-center disabled:opacity-50"
              >
                <Square className="size-4 fill-current" aria-hidden="true" />
              </button>
              <span
                role="status"
                className="relative flex flex-1 items-center gap-2 text-sm"
              >
                <span
                  aria-hidden="true"
                  className="size-2 animate-pulse rounded-full bg-white"
                />
                {t.direct.voice.recording}
              </span>
              <span className="relative text-sm tabular-nums">
                {clock(elapsed)} / 1:00
              </span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
