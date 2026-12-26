"use client";

import { VolumeX } from "lucide-react";
import { useState } from "react";
import { useFail } from "@/features/interactions/api";
import { Toggle } from "@/features/profile/Toggle";
import { useT } from "@/shared/i18n/LocaleProvider";
import { Button } from "@/shared/ui/button";
import { Dialog, DialogContent } from "@/shared/ui/dialog";
import { showToast } from "@/shared/ui/toast";
import { useEditOptions, type Post } from "../api";
import { MusicRow, type Music } from "../create/MusicPicker";
import {
  AltField,
  AudienceField,
  CollabField,
  TimeField,
} from "./OptionFields";
import { timeProblem, type AudienceChoice } from "./values";

// Ҳамаи интихобҳои муаллиф баъди нашр (018-AC1, AC6, AC9, AC11, AC13, AC22).
export function OptionsDialog({
  post,
  onClose,
}: {
  post: Post;
  onClose: () => void;
}) {
  const t = useT();
  const words = t.options;
  const edit = useEditOptions(post.id);
  const fail = useFail();
  const before: AudienceChoice = post.commentsOff
    ? "NOBODY"
    : post.commentAudience;
  const [aiLabel, setAiLabel] = useState(post.aiLabel);
  const [audience, setAudience] = useState(before);
  const [people, setPeople] = useState(post.collaborators);
  const [alts, setAlts] = useState<Record<string, string>>({});
  const [texts, setTexts] = useState<Record<string, string>>({});
  const [publishAt, setPublishAt] = useState(post.publishAt ?? null);
  const photos = post.media.filter((file) =>
    file.mimeType.startsWith("image/"),
  );
  const isScheduled = post.state === "SCHEDULED";
  const ids = (list: typeof people) => list.map((one) => one.id).join();
  // Танҳо он чи иваз шуд меравад.
  const body = {
    ...(aiLabel !== post.aiLabel && { aiLabel }),
    ...(audience !== before && { commentAudience: audience }),
    ...(Object.keys(alts).length > 0 && { alts }),
    ...(Object.keys(texts).length > 0 && { slideTexts: texts }),
    ...(ids(people) !== ids(post.collaborators) && {
      collaborators: people.map((one) => one.id),
    }),
    ...(isScheduled && publishAt !== post.publishAt && { publishAt }),
  };
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent title={words.title} className="md:w-[460px]">
        <form
          className="flex max-h-[80dvh] flex-col gap-4 overflow-y-auto p-5 text-sm"
          onSubmit={(event) => {
            event.preventDefault();
            if (!Object.keys(body).length) return onClose();
            edit.mutate(body, {
              onSuccess() {
                showToast(words.saved);
                onClose();
              },
              onError: fail,
            });
          }}
        >
          {isScheduled && (
            <TimeField value={publishAt ?? ""} onChange={setPublishAt} />
          )}
          <Toggle label={words.ai} checked={aiLabel} onChange={setAiLabel} />
          <AudienceField value={audience} onChange={setAudience} />
          <CollabField people={people} onChange={setPeople} />
          {photos.length > 0 && (
            <section aria-label={words.alt} className="flex flex-col gap-2">
              <h3 className="font-semibold">{words.alt}</h3>
              <p className="text-xs text-muted">{words.altHint}</p>
              {photos.map((file, index) => (
                <AltField
                  key={file.id}
                  label={words.altOf(index + 1)}
                  src={file.url}
                  value={alts[file.id] ?? file.alt ?? ""}
                  onChange={(text) => setAlts({ ...alts, [file.id]: text })}
                />
              ))}
            </section>
          )}
          {post.media.length > 1 && (
            <section
              aria-label={t.postTools.slideTexts}
              className="flex flex-col gap-2"
            >
              <h3 className="font-semibold">{t.postTools.slideTexts}</h3>
              <p className="text-xs text-muted">{t.postTools.slideTextsHint}</p>
              {post.media.map((file, index) => (
                <AltField
                  key={file.id}
                  max={500}
                  label={t.postTools.slideText(index + 1)}
                  src={file.poster ?? file.url}
                  value={texts[file.id] ?? file.text ?? ""}
                  onChange={(text) => setTexts({ ...texts, [file.id]: text })}
                />
              ))}
            </section>
          )}
          <AudioFields post={post} />
          <Button
            type="submit"
            size="profile"
            pending={edit.isPending}
            disabled={isScheduled && Boolean(timeProblem(publishAt))}
          >
            {words.save}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

// Садо дарҳол фиристода мешавад: барои Reel он дар навбати коркард меистад (018-AC14).
function AudioFields({ post }: { post: Post }) {
  const t = useT();
  const words = t.options;
  const edit = useEditOptions(post.id);
  const fail = useFail();
  const [music, setMusic] = useState<Music | null>(null);
  const hasVideo = post.media.some((file) =>
    file.mimeType.startsWith("video/"),
  );
  const send = (audio: Record<string, unknown>) =>
    edit.mutate(
      { audio },
      {
        onSuccess() {
          setMusic(null);
          showToast(words.saved);
        },
        onError: fail,
      },
    );
  return (
    <section
      aria-label={words.audio}
      className="flex flex-col gap-1 border-t border-line pt-3"
    >
      <h3 className="font-semibold">{words.audio}</h3>
      <p className="text-xs text-muted">{words.audioHint}</p>
      {post.audioChange && (
        <p
          role="status"
          className={
            post.audioChange === "FAILED" ? "text-danger-ink" : "text-muted"
          }
        >
          {post.audioChange === "FAILED"
            ? words.audioFailed
            : words.audioPending}
        </p>
      )}
      <MusicRow music={music} onChange={setMusic} />
      {music ? (
        <Button
          variant="secondary"
          pending={edit.isPending}
          onClick={() => send({ id: music.audio.id, startMs: music.startMs })}
        >
          {words.save}
        </Button>
      ) : (
        <div className="flex flex-wrap gap-2">
          <Button
            variant="secondary"
            disabled={edit.isPending}
            onClick={() => send({ muted: true })}
          >
            <VolumeX className="size-4" aria-hidden="true" />
            {words.mute}
          </Button>
          {hasVideo && (
            <Button
              variant="secondary"
              disabled={edit.isPending}
              onClick={() => send({ original: true })}
            >
              {words.restore}
            </Button>
          )}
        </div>
      )}
    </section>
  );
}
