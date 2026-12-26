"use client";

import { cn } from "cn";
import {
  Maximize,
  Mic,
  MicOff,
  Minimize,
  Phone,
  PhoneOff,
  Video,
  VideoOff,
} from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { PersonAvatar, usePersonName } from "@/features/direct/people";
import { useT } from "@/shared/i18n/LocaleProvider";
import { clock } from "./clock";
import {
  acceptCall,
  closeCall,
  endCall,
  startCall,
  toggleCamera,
  toggleMute,
  useCall,
  type Call,
} from "./session";

// Равзанаи занг болои ҳар саҳифа (014-AC12). Саҳифаро намебандад, пас ҳангоми занг навиштан мумкин аст.
export function CallLayer() {
  const call = useCall((state) => state.call);
  return call && <CallWindow call={call} />;
}

function CallWindow({ call }: { call: Call }) {
  const t = useT();
  const name = usePersonName()(call.person);
  const box = useRef<HTMLElement>(null);
  const { phase, video, local, remote } = call;
  const live = ["active", "reconnecting"].includes(phase);
  const showRemote = video && live && remote && call.theirCamera;
  const [full, setFull] = useState(false);
  useEffect(() => {
    const change = () =>
      setFull(document.fullscreenElement === box.current && !!box.current);
    document.addEventListener("fullscreenchange", change);
    return () => document.removeEventListener("fullscreenchange", change);
  }, []);
  return (
    <section
      ref={box}
      role="dialog"
      aria-label={t.calls.window(name)}
      data-theme="dark"
      className={cn(
        "pointer-events-auto fixed z-[70] flex flex-col overflow-hidden bg-bg text-ink shadow-2xl",
        full
          ? "inset-0"
          : "inset-x-2 top-2 rounded-3xl border border-line md:inset-x-auto md:top-auto md:right-6 md:bottom-6 md:w-90",
      )}
    >
      {live && remote && <Sound stream={remote} />}
      {video && phase !== "over" ? (
        <div
          className={cn(
            "relative w-full bg-black",
            full ? "min-h-0 flex-1" : "aspect-3/4 max-h-[55dvh]",
          )}
        >
          {showRemote ? (
            <Picture
              stream={remote}
              label={t.calls.theirVideo(name)}
              className="size-full object-contain"
            />
          ) : (
            <div className="flex size-full flex-col items-center justify-center gap-3 p-4 text-center">
              <PersonAvatar person={call.person} className="size-24 text-4xl" />
              <p className="max-w-full truncate text-lg font-semibold">
                {name}
              </p>
            </div>
          )}
          {local && call.camera && (
            <Picture
              stream={local}
              label={t.calls.yourVideo}
              mirrored
              className="absolute right-3 bottom-3 aspect-3/4 w-24 rounded-xl border border-line object-cover"
            />
          )}
        </div>
      ) : (
        <div className="flex flex-col items-center gap-3 px-4 pt-6 text-center">
          <PersonAvatar person={call.person} className="size-20 text-3xl" />
          <p className="max-w-full truncate text-lg font-semibold">{name}</p>
        </div>
      )}
      <div className="flex shrink-0 flex-col items-center gap-4 p-4 text-center text-sm">
        <Status call={call} name={name} />
        {video && !call.hasCamera && local && (
          <p className="text-xs text-muted">{t.calls.noCamera}</p>
        )}
        <div className="flex flex-wrap items-start justify-center gap-4">
          {phase === "incoming" ? (
            <>
              <Round label={t.calls.decline} tone="danger" onClick={endCall}>
                <PhoneOff aria-hidden="true" />
              </Round>
              <Round label={t.calls.accept} tone="accept" onClick={acceptCall}>
                {video ? (
                  <Video aria-hidden="true" />
                ) : (
                  <Phone aria-hidden="true" />
                )}
              </Round>
            </>
          ) : phase === "over" ? (
            <>
              <Round label={t.calls.close} onClick={closeCall}>
                <PhoneOff aria-hidden="true" />
              </Round>
              <Round
                label={t.calls.again}
                tone="accept"
                onClick={() =>
                  startCall(call.conversationId, call.person, call.video)
                }
              >
                <Phone aria-hidden="true" />
              </Round>
            </>
          ) : (
            <>
              <Round
                label={call.muted ? t.calls.unmute : t.calls.mute}
                pressed={call.muted}
                disabled={!local}
                onClick={toggleMute}
              >
                {call.muted ? (
                  <MicOff aria-hidden="true" />
                ) : (
                  <Mic aria-hidden="true" />
                )}
              </Round>
              {video && (
                <>
                  <Round
                    label={call.camera ? t.calls.cameraOff : t.calls.cameraOn}
                    pressed={!call.camera}
                    disabled={!call.hasCamera}
                    onClick={toggleCamera}
                  >
                    {call.camera ? (
                      <Video aria-hidden="true" />
                    ) : (
                      <VideoOff aria-hidden="true" />
                    )}
                  </Round>
                  <Round
                    label={full ? t.calls.exitFullscreen : t.calls.fullscreen}
                    onClick={() =>
                      full
                        ? document.exitFullscreen().catch(() => {})
                        : box.current?.requestFullscreen?.().catch(() => {})
                    }
                  >
                    {full ? (
                      <Minimize aria-hidden="true" />
                    ) : (
                      <Maximize aria-hidden="true" />
                    )}
                  </Round>
                </>
              )}
              <Round label={t.calls.end} tone="danger" onClick={endCall}>
                <PhoneOff aria-hidden="true" />
              </Round>
            </>
          )}
        </div>
      </div>
    </section>
  );
}

function Status({ call, name }: { call: Call; name: string }) {
  const t = useT();
  const { phase, startedAt, result, video } = call;
  const [now, setNow] = useState(() => Date.now());
  const ticking = phase === "active" && startedAt !== null;
  useEffect(() => {
    if (!ticking) return;
    const timer = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(timer);
  }, [ticking]);
  if (ticking) {
    const time = clock(Math.max(0, now - startedAt));
    return (
      <p
        role="timer"
        aria-label={t.calls.time(time)}
        className="tabular-nums text-muted"
      >
        {time}
      </p>
    );
  }
  const text =
    phase === "over"
      ? t.calls.results[result ?? "ended"]
      : phase === "incoming"
        ? video
          ? t.calls.incomingVideo(name)
          : t.calls.incoming(name)
        : phase === "calling"
          ? t.calls.calling
          : phase === "reconnecting"
            ? t.calls.reconnecting
            : t.calls.connecting;
  return (
    <p role={phase === "incoming" ? "alert" : "status"} className="max-w-full">
      {text}
    </p>
  );
}

function Picture({
  stream,
  label,
  mirrored = false,
  className,
}: {
  stream: MediaStream;
  label: string;
  mirrored?: boolean;
  className: string;
}) {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    if (ref.current) ref.current.srcObject = stream;
  }, [stream]);
  // Бе садо: овоз аз <audio>-и ҷудо меояд, то ҳангоми хомӯшии камера гум нашавад.
  return (
    <video
      ref={ref}
      autoPlay
      muted
      playsInline
      aria-label={label}
      className={cn(mirrored && "-scale-x-100", className)}
    />
  );
}

function Sound({ stream }: { stream: MediaStream }) {
  const ref = useRef<HTMLAudioElement>(null);
  useEffect(() => {
    if (ref.current) ref.current.srcObject = stream;
  }, [stream]);
  return <audio ref={ref} autoPlay data-call-sound />;
}

const TONES = {
  plain:
    "bg-secondary text-ink hover:bg-line aria-pressed:bg-ink aria-pressed:text-bg",
  danger: "bg-[#c7253a] text-white hover:opacity-90",
  accept: "bg-[#0b7a3b] text-white hover:opacity-90",
};
const Round = ({
  label,
  tone = "plain",
  pressed,
  disabled,
  onClick,
  children,
}: {
  label: string;
  tone?: keyof typeof TONES;
  pressed?: boolean;
  disabled?: boolean;
  onClick: () => void;
  children: ReactNode;
}) => (
  <button
    type="button"
    aria-label={label}
    title={label}
    aria-pressed={pressed}
    disabled={disabled}
    onClick={onClick}
    className={cn(
      "flex size-13 items-center justify-center rounded-full transition-colors duration-150 disabled:opacity-40 [&_svg]:size-6",
      TONES[tone],
    )}
  >
    {children}
  </button>
);
