"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { cn } from "cn";
import { Check, Music2, Upload, Video } from "lucide-react";
import { useRef, useState } from "react";
import { useFail } from "@/features/interactions/api";
import { RowsSkeleton } from "@/features/interactions/RowsSkeleton";
import type { Audio } from "@/features/posts/api";
import { LoadError } from "@/features/profile/LoadError";
import { LoadMore } from "@/features/profile/LoadMore";
import { useT } from "@/shared/i18n/LocaleProvider";
import { Button } from "@/shared/ui/button";
import { Field } from "@/shared/ui/input";
import { useSavedAudio } from "../api";
import { AudioButton } from "../AudioButton";
import { audioTitle } from "../audioTitle";
import { seconds } from "./CoverPicker";
import { AUDIO_ACCEPT, readAudio, type AudioFile } from "./reelFiles";
import { change, useReelCreate } from "./reelStore";
import { sendAudio } from "./saveReel";
import { Track } from "./Track";

export function SoundStep() {
  const t = useT();
  const words = t.reels.create;
  const s = useReelCreate();
  const { audio } = s;
  const query = useSavedAudio();
  const saved =
    query.data?.pages
      .flatMap((page) => page.items)
      .flatMap((item) => (item.audio ? [item.audio] : [])) ?? [];
  // Садои аз саҳифаи аудио омада метавонад дар Saved набошад.
  const list = [
    ...(audio && !saved.some(({ id }) => id === audio.id) ? [audio] : []),
    ...saved,
  ];
  const choose = (next: Audio | null) =>
    change({ audio: next, audioStartMs: 0, audioLost: false });
  const percent = (value: number) => `${value}%`;
  return (
    <div className="flex flex-col gap-4 p-4">
      {s.audioLost && (
        <p role="alert" className="text-sm text-danger-ink">
          {words.audioLost}
        </p>
      )}
      <div role="radiogroup" aria-label={words.sound}>
        <Option
          on={!audio}
          icon={<Video className="size-5" aria-hidden="true" />}
          name={words.noAudio}
          onChoose={() => choose(null)}
        />
        {list.map((one) => (
          <div key={one.id} className="flex items-center gap-1">
            <Option
              on={audio?.id === one.id}
              icon={<Music2 className="size-5" aria-hidden="true" />}
              name={audioTitle(t, one)}
              hint={`${seconds(one.durationMs)} s`}
              onChoose={() => choose(one)}
            />
            <AudioButton audio={one} />
          </div>
        ))}
        {!query.data &&
          (query.error ? (
            <LoadError
              error={query.error}
              pending={query.isFetching}
              onRetry={() => query.refetch()}
            />
          ) : (
            <RowsSkeleton />
          ))}
        <LoadMore query={query} />
      </div>
      <AudioUpload onReady={choose} />
      {audio && audio.durationMs > 1000 && (
        <Labelled
          label={words.audioStart}
          value={`${seconds(s.audioStartMs)} s`}
        >
          <Track
            labels={[words.audioStart]}
            values={[s.audioStartMs]}
            max={audio.durationMs - 1000}
            text={seconds}
            onChange={([audioStartMs]) => change({ audioStartMs })}
          />
        </Labelled>
      )}
      <Labelled label={words.videoVolume} value={percent(s.videoVolume)}>
        <Track
          labels={[words.videoVolume]}
          values={[s.videoVolume]}
          max={100}
          step={5}
          text={percent}
          onChange={([videoVolume]) => change({ videoVolume })}
        />
      </Labelled>
      {audio && (
        <Labelled label={words.audioVolume} value={percent(s.audioVolume)}>
          <Track
            labels={[words.audioVolume]}
            values={[s.audioVolume]}
            max={100}
            step={5}
            text={percent}
            onChange={([audioVolume]) => change({ audioVolume })}
          />
        </Labelled>
      )}
    </div>
  );
}

const Labelled = ({
  label,
  value,
  children,
}: {
  label: string;
  value: string;
  children: React.ReactNode;
}) => (
  <div>
    <p className="flex justify-between text-sm">
      <span>{label}</span>
      <span className="text-muted">{value}</span>
    </p>
    {children}
  </div>
);

const Option = ({
  on,
  icon,
  name,
  hint,
  onChoose,
}: {
  on: boolean;
  icon: React.ReactNode;
  name: string;
  hint?: string;
  onChoose: () => void;
}) => (
  <button
    type="button"
    role="radio"
    aria-checked={on}
    onClick={onChoose}
    className={cn(
      "flex min-h-13 w-full min-w-0 items-center gap-3 rounded-xl px-3 py-2 text-left text-sm hover:bg-surface",
      on && "bg-surface",
    )}
  >
    {icon}
    <span className="min-w-0 flex-1">
      <span className="block truncate font-semibold">{name}</span>
      {hint && <span className="text-xs text-muted">{hint}</span>}
    </span>
    {on && <Check className="size-5 text-primary" aria-hidden="true" />}
  </button>
);

// Аудиои худам: интихоби файл, ном, боргузорӣ.
function AudioUpload({ onReady }: { onReady: (audio: Audio) => void }) {
  const t = useT();
  const words = t.reels.create;
  const client = useQueryClient();
  const input = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<AudioFile | null>(null);
  const [title, setTitle] = useState("");
  const [problem, setProblem] = useState<string | null>(null);
  const [progress, setProgress] = useState(0);
  const send = useMutation({
    mutationFn: () => sendAudio(file!, title, setProgress),
    onSuccess(audio) {
      setFile(null);
      onReady(audio);
      return client.invalidateQueries({ queryKey: ["audio-saved"] });
    },
    onError: useFail(),
  });
  const pick = async (chosen?: File) => {
    if (!chosen) return;
    setProblem(null);
    const result = await readAudio(chosen);
    if ("code" in result)
      return setProblem(words[result.code](result.name, result.limit));
    setProgress(0);
    setFile(result);
    setTitle(chosen.name.replace(/\.[^.]+$/, "").slice(0, 100));
  };
  return (
    <div>
      <input
        ref={input}
        type="file"
        hidden
        accept={AUDIO_ACCEPT}
        aria-label={words.addAudio}
        onChange={(event) => {
          pick(event.target.files?.[0]);
          event.target.value = "";
        }}
      />
      {file ? (
        <form
          className="flex flex-col gap-3 rounded-xl border border-line p-3"
          onSubmit={(event) => {
            event.preventDefault();
            send.mutate();
          }}
        >
          <Field
            label={words.audioName}
            value={title}
            maxLength={100}
            onChange={(event) => setTitle(event.target.value)}
          />
          <Button
            type="submit"
            size="profile"
            pending={send.isPending}
            disabled={!title.trim()}
          >
            {words.audioUpload}
            {send.isPending && ` ${Math.floor(progress * 100)}%`}
          </Button>
        </form>
      ) : (
        <>
          <Button variant="secondary" onClick={() => input.current?.click()}>
            <Upload className="size-4" aria-hidden="true" />
            {words.addAudio}
          </Button>
          <p className="pt-1 text-xs text-muted">{words.audioHint}</p>
        </>
      )}
      {problem && (
        <p role="alert" className="pt-2 text-sm break-words text-danger-ink">
          {problem}
        </p>
      )}
    </div>
  );
}
