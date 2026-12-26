"use client";

import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { useFail } from "@/features/interactions/api";
import { LoadError } from "@/features/profile/LoadError";
import type { ApiError } from "@/shared/api/client";
import { useT } from "@/shared/i18n/LocaleProvider";
import { Button } from "@/shared/ui/button";
import { Input } from "@/shared/ui/input";
import { PageLoading } from "@/shared/ui/PageLoading";
import { SafeLink } from "@/shared/ui/SafeLink";
import { Select } from "@/shared/ui/select";
import { startLive, useLimits, type Audience, type Limits } from "./api";
import { closeCamera, openCamera, useCamera } from "./camera";

const MAX_TITLE = 60;

export function CreateLive() {
  const t = useT();
  const { data, error, isFetching, refetch } = useLimits();
  if (!data)
    return error ? (
      <LoadError error={error} pending={isFetching} onRetry={() => refetch()} />
    ) : (
      <PageLoading />
    );
  if (data.activeId)
    return (
      <Notice text={t.live.activeTitle}>
        <Button asChild size="profile">
          <SafeLink href={`/live/${data.activeId}`}>{t.live.back}</SafeLink>
        </Button>
      </Notice>
    );
  if (!data.allowed)
    return (
      <Notice
        text={
          data.reason === "PRIVATE"
            ? t.live.private
            : t.live.followers(data.needed, data.followers)
        }
      >
        <Button asChild size="profile" variant="secondary">
          <SafeLink href="/">{t.live.toHome}</SafeLink>
        </Button>
      </Notice>
    );
  return <Setup limits={data} />;
}

const Notice = ({ text, children }: { text: string; children: ReactNode }) => {
  const t = useT();
  return (
    <div className="mx-auto flex max-w-100 flex-col items-center gap-5 px-6 py-24 text-center">
      <h1 className="text-xl font-bold">{t.live.title}</h1>
      <p>{text}</p>
      {children}
    </div>
  );
};

function Setup({ limits }: { limits: Limits }) {
  const t = useT();
  const router = useRouter();
  const fail = useFail();
  const [title, setTitle] = useState("");
  const [audience, setAudience] = useState<Audience>("ALL");
  const [pending, setPending] = useState(false);
  const { stream, problem, opening, devices } = useCamera();
  const started = useRef(false); // камера ба саҳифаи эфир мегузарад ва хомӯш намешавад
  const key = useRef({ of: "", value: "" });
  const video = useRef<HTMLVideoElement>(null);
  const audienceId = useId();

  useEffect(() => {
    void openCamera();
    return () => {
      if (!started.current) closeCamera();
    };
  }, []);
  useEffect(() => {
    if (video.current) video.current.srcObject = stream;
  }, [stream]);

  const noFriends = audience === "CLOSE_FRIENDS" && !limits.closeFriends;
  const begin = async () => {
    const body = { title: title.trim() || null, audience };
    const text = JSON.stringify(body);
    // Такрор баъди хатои шабака эфири дуюм намесозад.
    if (key.current.of !== text)
      key.current = { of: text, value: crypto.randomUUID() };
    setPending(true);
    try {
      const { id } = await startLive(body, key.current.value);
      started.current = true;
      router.replace(`/live/${id}`);
    } catch (error) {
      key.current = { of: "", value: "" };
      setPending(false);
      fail(error as ApiError);
    }
  };
  const list = (kind: MediaDeviceKind) =>
    devices.filter((one) => one.kind === kind && one.deviceId);
  const current = (kind: "video" | "audio") =>
    (kind === "video"
      ? stream?.getVideoTracks()
      : stream?.getAudioTracks())?.[0]?.getSettings().deviceId ?? "";

  return (
    <div className="mx-auto flex max-w-[860px] flex-col gap-6 px-4 py-6 md:flex-row md:py-10">
      <div className="relative mx-auto aspect-9/16 max-h-[70dvh] w-full max-w-90 overflow-hidden rounded-2xl bg-black text-white">
        <video
          ref={video}
          autoPlay
          muted
          playsInline
          className="absolute inset-0 size-full -scale-x-100 object-cover"
        />
        {!stream && (
          <p
            role="status"
            className="absolute inset-0 flex flex-col items-center justify-center gap-4 p-6 text-center text-sm"
          >
            {problem ? t.live.problem[problem] : t.live.opening}
            {problem && problem !== "insecure" && (
              <Button onClick={() => void openCamera()}>
                {t.common.retry}
              </Button>
            )}
          </p>
        )}
        {stream && <Level stream={stream} />}
      </div>
      <form
        className="flex flex-1 flex-col gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          void begin();
        }}
      >
        <h1 className="text-xl font-bold">{t.live.title}</h1>
        <p className="text-sm text-muted">{t.live.previewHint}</p>
        <Input
          value={title}
          maxLength={MAX_TITLE}
          aria-label={t.live.name}
          placeholder={t.live.name}
          onChange={(event) => setTitle(event.target.value)}
        />
        <fieldset className="flex flex-col gap-1">
          <legend id={audienceId} className="pb-1 text-sm font-semibold">
            {t.live.audience}
          </legend>
          {(["ALL", "CLOSE_FRIENDS"] as const).map((value) => (
            <label key={value} className="flex min-h-11 items-center gap-3">
              <input
                type="radio"
                name="audience"
                checked={audience === value}
                onChange={() => setAudience(value)}
                className="size-5 accent-primary"
              />
              {value === "ALL" ? t.live.all : t.live.closeFriends}
            </label>
          ))}
          {noFriends && (
            <p role="alert" className="text-sm text-danger-ink">
              {t.live.noFriends}
            </p>
          )}
        </fieldset>
        {(["video", "audio"] as const).map((kind) => {
          const options = list(kind === "video" ? "videoinput" : "audioinput");
          const label = kind === "video" ? t.live.camera : t.live.microphone;
          return (
            options.length > 0 && (
              <label key={kind} className="flex flex-col gap-1 text-sm">
                <span className="font-semibold">{label}</span>
                <Select
                  value={current(kind)}
                  disabled={opening || pending}
                  onChange={(event) =>
                    void openCamera({
                      camera: current("video"),
                      microphone: current("audio"),
                      [kind === "video" ? "camera" : "microphone"]:
                        event.target.value,
                    })
                  }
                >
                  {options.map((one, index) => (
                    <option key={one.deviceId} value={one.deviceId}>
                      {one.label || `${label} ${index + 1}`}
                    </option>
                  ))}
                </Select>
              </label>
            )
          );
        })}
        {!limits.recording && (
          <p className="text-sm text-danger-ink">{t.live.noRecording}</p>
        )}
        <Button
          type="submit"
          size="profile"
          pending={pending}
          disabled={!stream || noFriends}
        >
          {t.live.start}
        </Button>
      </form>
    </div>
  );
}

// Нишондиҳандаи садо: корбар пеш аз оғоз мебинад, ки микрофон кор мекунад.
function Level({ stream }: { stream: MediaStream }) {
  const t = useT();
  const bar = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (!stream.getAudioTracks().length) return;
    const context = new AudioContext();
    const analyser = context.createAnalyser();
    analyser.fftSize = 256;
    const source = context.createMediaStreamSource(stream);
    source.connect(analyser);
    const data = new Uint8Array(analyser.fftSize);
    const timer = setInterval(() => {
      analyser.getByteTimeDomainData(data);
      const peak = Math.max(...data.map((value) => Math.abs(value - 128)));
      if (bar.current)
        bar.current.style.width = `${Math.min(100, (peak / 64) * 100)}%`;
    }, 100);
    return () => {
      clearInterval(timer);
      void context.close();
    };
  }, [stream]);
  return (
    <span
      role="img"
      aria-label={t.live.level}
      className="absolute inset-x-4 bottom-4 h-1.5 overflow-hidden rounded-full bg-white/30"
    >
      <span
        ref={bar}
        className="block h-full w-0 bg-[#1cd14f] transition-[width] duration-100"
      />
    </span>
  );
}
