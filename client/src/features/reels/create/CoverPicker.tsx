"use client";

import { ImageUp } from "lucide-react";
import { useRef } from "react";
import { useT } from "@/shared/i18n/LocaleProvider";
import { Button } from "@/shared/ui/button";
import { COVER_ACCEPT } from "./reelFiles";
import { Film, Track } from "./Track";

export const seconds = (ms: number) => (ms / 1000).toFixed(1);

// Муқова: кадри видео ё акси худам. Дар Create ва дар менюи Reel-и нашршуда якхела.
export function CoverPicker({
  frames,
  length,
  atMs,
  hasFile,
  onAt,
  onFile,
}: {
  frames: string[];
  length: number;
  atMs: number;
  hasFile: boolean;
  onAt: (ms: number) => void; // ҳамзамон акси худамро мебардорад
  onFile: (file?: File) => void;
}) {
  const t = useT();
  const input = useRef<HTMLInputElement>(null);
  const words = t.reels.create;
  return (
    <div className="flex flex-col gap-3">
      <input
        ref={input}
        type="file"
        hidden
        accept={COVER_ACCEPT}
        aria-label={words.coverFile}
        onChange={(event) => {
          onFile(event.target.files?.[0]);
          event.target.value = "";
        }}
      />
      {length > 0 && !hasFile && (
        <Track
          labels={[words.coverTime]}
          values={[atMs]}
          max={length}
          text={(value) => `${seconds(value)}`}
          onChange={([value]) => onAt(value)}
        >
          <Film frames={frames} />
        </Track>
      )}
      <div className="flex gap-2">
        <Button variant="secondary" onClick={() => input.current?.click()}>
          <ImageUp className="size-4" aria-hidden="true" />
          {words.coverFile}
        </Button>
        {hasFile && (
          <Button variant="secondary" onClick={() => onAt(atMs)}>
            {words.coverFrame}
          </Button>
        )}
      </div>
    </div>
  );
}
