"use client";

import { useT } from "@/shared/i18n/LocaleProvider";
import { splitToClips } from "./clips";
import { AddClip } from "./ClipsStep";
import { Button } from "@/shared/ui/button";
import { CoverPicker, seconds } from "./CoverPicker";
import { change, chooseCover, setTrim, useReelCreate } from "./reelStore";
import { Film, Track } from "./Track";
import { useFrames } from "./useFrames";

const SECOND = 1000;

export function CutStep() {
  const t = useT();
  const words = t.reels.create;
  const { source, trim, coverAtMs, coverFile } = useReelCreate();
  const duration = source?.durationMs ?? 0;
  const frames = useFrames(source?.url, duration);
  const part = (ms: number) => `${(ms / duration) * 100}%`;
  const length = trim.endMs - trim.startMs;
  // Навори муқова танҳо кадрҳои қисми боқимондаро нишон медиҳад.
  const time = (index: number) => ((index + 0.5) / frames.length) * duration;
  const kept = frames.filter(
    (_, i) => time(i) >= trim.startMs && time(i) <= trim.endMs,
  );
  const middle = Math.floor(
    ((trim.startMs + length / 2) / duration) * frames.length,
  );
  // Draft-и якклипа файли худро дар сервер дорад, онро ба клип табдил намедиҳем.
  const canSplit = Boolean(source?.file) && duration > 0;
  return (
    <div className="flex flex-col gap-6 p-4">
      {duration > 0 ? (
        <section>
          <h3 className="pb-2 text-sm font-semibold">{words.trim}</h3>
          <Track
            labels={[words.start, words.end]}
            values={[trim.startMs, trim.endMs]}
            max={duration}
            // Видеои аз 1 сония кӯтоҳ пурра мемонад.
            gap={Math.min(SECOND, duration) / 100}
            text={(value) => seconds(value)}
            onChange={([from, to]) => setTrim(from, to)}
          >
            <Film frames={frames}>
              <span
                className="absolute inset-y-0 left-0 bg-bg/75"
                style={{ width: part(trim.startMs) }}
              />
              <span
                className="absolute inset-y-0 right-0 bg-bg/75"
                style={{ width: part(duration - trim.endMs) }}
              />
            </Film>
          </Track>
          <p role="status" className="pt-2 text-sm text-muted">
            {words.length(seconds(length))}
          </p>
        </section>
      ) : (
        <p className="text-sm text-muted">{words.noPreview}</p>
      )}
      {canSplit && (
        <div className="flex flex-wrap gap-2">
          <AddClip />
          <Button variant="secondary" onClick={splitToClips}>
            {t.reelExtras.speed}
          </Button>
        </div>
      )}
      <section>
        <h3 className="pb-2 text-sm font-semibold">{words.cover}</h3>
        <CoverPicker
          frames={kept.length ? kept : frames.slice(middle, middle + 1)}
          length={length}
          atMs={coverAtMs}
          hasFile={coverFile !== null}
          onAt={(value) =>
            change({
              coverAtMs: value,
              coverFile: null,
              look: trim.startMs + value,
            })
          }
          onFile={chooseCover}
        />
      </section>
    </div>
  );
}
