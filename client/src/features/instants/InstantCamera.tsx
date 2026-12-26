"use client";

import { LayoutGrid, RefreshCw, Zap, ZapOff } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useT } from "@/shared/i18n/LocaleProvider";
import { Avatar } from "@/shared/ui/Avatar";
import { Button } from "@/shared/ui/button";
import { useInstants, type Received } from "./api";
import {
  AudiencePicker,
  useAudience,
  type AudienceState,
} from "./AudiencePicker";
import { testShot, toPhoto, type Photo } from "./photo";
import { CloseButton, IconButton, PHOTO, Screen, ScreenHeader } from "./Screen";
import { SendScreen } from "./SendScreen";

type Problem = "noCamera" | "denied" | "unsupported";
const problemOf = (error: DOMException): Problem =>
  error.name === "NotAllowedError" || error.name === "SecurityError"
    ? "denied"
    : error.name === "NotFoundError" || error.name === "OverconstrainedError"
      ? "noCamera"
      : "unsupported";
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

// Камера → акс → матн ва одамон → фиристодан. Галерея, филтр ва таҳрир нест (013-AC15).
export function InstantCamera({
  onClose,
  onView,
  onMemories,
}: {
  onClose: () => void;
  onView: (list: Received[]) => void;
  onMemories: () => void;
}) {
  const t = useT();
  const audience = useAudience();
  const [sent, setSent] = useState(0);
  const [photo, setPhoto] = useState<Photo | null>(null);
  const url = photo?.url;
  useEffect(
    () => () => {
      if (url) URL.revokeObjectURL(url);
    },
    [url],
  );
  // Баъди фиристодан камера боз тайёр аст, хабар худаш гум мешавад.
  useEffect(() => {
    if (!sent) return;
    const timer = setTimeout(() => setSent(0), 3000);
    return () => clearTimeout(timer);
  }, [sent]);
  return (
    <Screen title={t.instants.new} onClose={onClose}>
      <p
        role="status"
        className="pointer-events-none absolute inset-x-0 top-20 z-10 flex justify-center"
      >
        {sent > 0 && !photo && (
          <span className="rounded-full bg-white px-4 py-2 font-semibold text-black shadow-lg">
            {t.instants.sent(sent)}
          </span>
        )}
      </p>
      {photo ? (
        <SendScreen
          photo={photo}
          audience={audience}
          onAgain={() => setPhoto(null)}
          onSent={(count) => {
            setPhoto(null);
            setSent(count);
          }}
        />
      ) : (
        <Viewfinder
          audience={audience}
          onPhoto={setPhoto}
          onView={onView}
          onMemories={onMemories}
        />
      )}
    </Screen>
  );
}

function Viewfinder({
  audience,
  onPhoto,
  onView,
  onMemories,
}: {
  audience: AudienceState;
  onPhoto: (photo: Photo) => void;
  onView: (list: Received[]) => void;
  onMemories: () => void;
}) {
  const t = useT();
  const waiting = useInstants().data?.instants ?? [];
  const video = useRef<HTMLVideoElement>(null);
  const [problem, setProblem] = useState<Problem | null>(null);
  const [ready, setReady] = useState(false);
  const [facing, setFacing] = useState<"user" | "environment">("user");
  const [several, setSeveral] = useState(false);
  const [flash, setFlash] = useState(false);
  const [glow, setGlow] = useState(false);
  const [taking, setTaking] = useState(false);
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

  async function take() {
    const element = video.current;
    if (!element?.videoWidth || taking) return;
    setTaking(true);
    const [track] = (element.srcObject as MediaStream).getVideoTracks();
    // Камераи асосии телефон чароғак дорад. Барои камераи пеш худи экран сафед мешавад.
    const torch = (track.getCapabilities?.() as { torch?: boolean })?.torch;
    const light = (on: boolean) =>
      torch
        ? track
            .applyConstraints({
              advanced: [{ torch: on } as MediaTrackConstraintSet],
            })
            .catch(() => {})
        : setGlow(on);
    if (flash) {
      await light(true);
      await wait(300);
    }
    // Ҳамон қисме, ки дар экран намоён буд.
    const photo = await toPhoto(
      element,
      element.videoWidth,
      element.videoHeight,
      element.clientWidth / element.clientHeight,
    );
    if (flash) await light(false);
    setTaking(false);
    if (photo) onPhoto(photo);
    else setProblem("unsupported");
  }

  return (
    <>
      <ScreenHeader
        title={t.instants.new}
        end={
          <>
            <IconButton
              aria-label={t.instants.archiveOpen}
              onClick={onMemories}
            >
              <LayoutGrid className="size-6" aria-hidden="true" />
            </IconButton>
            {waiting.length > 0 && (
              <button
                type="button"
                aria-label={t.instants.waiting(waiting.length)}
                onClick={() => onView(waiting)}
                className="relative flex size-11 items-center justify-center"
              >
                <Avatar
                  name={waiting[0].author.username}
                  mediaId={waiting[0].author.avatarMediaId}
                  className="size-9 rotate-6 rounded-xl"
                />
                <span className="absolute top-0 left-0 min-w-5 rounded-full bg-badge px-1 text-center text-[11px] leading-5 font-semibold text-white">
                  {waiting.length}
                </span>
              </button>
            )}
          </>
        }
      >
        <CloseButton />
      </ScreenHeader>
      <div className="flex min-h-0 flex-1 items-center justify-center">
        <div className={PHOTO}>
          {problem ? (
            <div className="flex size-full flex-col items-center justify-center gap-4 p-8 text-center">
              <p role="alert">{t.instants[problem]}</p>
              <Button
                size="profile"
                onClick={() => {
                  setProblem(null);
                  setReady(false);
                  setTurn(turn + 1);
                }}
              >
                {t.common.retry}
              </Button>
              {/* Дар компютери бе камера низ роҳи пурраро санҷидан мумкин аст. */}
              <Button
                variant="secondary"
                size="profile"
                onClick={async () => {
                  const photo = await testShot(t.instants.testLabel);
                  if (photo) onPhoto(photo);
                }}
              >
                {t.instants.testShot}
              </Button>
            </div>
          ) : (
            <>
              <video
                ref={video}
                autoPlay
                muted
                playsInline
                aria-label={t.instants.camera}
                onLoadedData={() => setReady(true)}
                className={`size-full object-cover ${facing === "user" ? "-scale-x-100" : ""}`}
              />
              {!ready && (
                <p
                  role="status"
                  className="absolute inset-0 flex items-center justify-center"
                >
                  {t.instants.opening}
                </p>
              )}
            </>
          )}
        </div>
      </div>
      <div className="flex shrink-0 flex-col items-center gap-8 pt-4 pb-7">
        <div className="flex items-center gap-10">
          <IconButton
            aria-label={t.instants.flash}
            aria-pressed={flash}
            disabled={Boolean(problem)}
            onClick={() => setFlash(!flash)}
            className="bg-white/10"
          >
            {flash ? (
              <Zap
                className="size-6 fill-[#ffd600] text-[#ffd600]"
                aria-hidden="true"
              />
            ) : (
              <ZapOff className="size-6" aria-hidden="true" />
            )}
          </IconButton>
          <button
            type="button"
            aria-label={t.instants.take}
            disabled={!ready || taking || Boolean(problem)}
            onClick={take}
            className="size-21 rounded-full border-[6px] border-[#8b93a7] bg-white transition-transform active:scale-90 disabled:opacity-50"
          />
          <IconButton
            aria-label={t.instants.flip}
            disabled={!several || taking || Boolean(problem)}
            onClick={() => {
              setReady(false);
              setFacing(facing === "user" ? "environment" : "user");
            }}
            className="bg-white/10"
          >
            <RefreshCw className="size-6" aria-hidden="true" />
          </IconButton>
        </div>
        <AudiencePicker audience={audience} />
      </div>
      {glow && <span className="absolute inset-0 z-10 bg-white" />}
    </>
  );
}
