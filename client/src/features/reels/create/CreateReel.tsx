"use client";

import { cn } from "cn";
import { ArrowLeft, LoaderCircle } from "lucide-react";
import { useEffect, useLayoutEffect, useRef } from "react";
import { countCharacters, MAX_CAPTION } from "@/features/posts/captionText";
import { DANGER, SMALL_DIALOG } from "@/features/profile/ConfirmDialog";
import { sessionEnded } from "@/shared/api/client";
import { useT } from "@/shared/i18n/LocaleProvider";
import { Button } from "@/shared/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFrame,
  DialogTitle,
} from "@/shared/ui/dialog";
import { addClips, clipsLength, MAX_TOTAL_MS } from "./clips";
import { ClipsStep } from "./ClipsStep";
import { CutStep } from "./CutStep";
import { DetailsStep } from "./DetailsStep";
import { chooseFiles, PickStep } from "./PickStep";
import { ReelPreview } from "./ReelPreview";
import { resetReel, useReelCreate, type ReelPhase } from "./reelStore";
import { SaveStep } from "./SaveStep";
import { timeProblem } from "@/features/posts/options/values";
import { cancelReel } from "./saveReel";
import { SoundStep } from "./SoundStep";
import { useSaveReel } from "./useSaveReel";

const STEPS: Partial<Record<ReelPhase, () => React.ReactNode>> = {
  cut: CutStep,
  sound: SoundStep,
  details: DetailsStep,
};

// Дар AppShell меистад: гузариш ба саҳифаи дигар видео ва танзимҳоро гум намекунад.
export function CreateReel() {
  const { open, closing, phase, dirty, reading, problem } = useReelCreate();
  const t = useT();
  const many = useReelCreate((state) => state.clips.length > 0);
  const Step = phase === "cut" && many ? ClipsStep : STEPS[phase];
  const unsaved = dirty && phase !== "processing";
  const changed = useRef(0);
  useLayoutEffect(() => {
    changed.current = performance.now();
  }, [phase]);
  useEffect(() => {
    if (!unsaved) return;
    const warn = (event: BeforeUnloadEvent) =>
      !sessionEnded() && event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [unsaved]);
  // Видеоро ба ҳар ҷойи равзана партофтан мумкин аст, браузер онро худаш намекушояд.
  useEffect(() => {
    if (!open) return;
    const hasFiles = (event: DragEvent) =>
      event.dataTransfer?.types.includes("Files");
    const over = (event: DragEvent) => {
      if (hasFiles(event)) event.preventDefault();
    };
    const drop = (event: DragEvent) => {
      if (!hasFiles(event)) return;
      event.preventDefault();
      if (useReelCreate.getState().phase === "pick")
        chooseFiles([...(event.dataTransfer?.files ?? [])]);
      else if (useReelCreate.getState().clips.length)
        addClips([...(event.dataTransfer?.files ?? [])]);
    };
    window.addEventListener("dragover", over);
    window.addEventListener("drop", drop);
    return () => {
      window.removeEventListener("dragover", over);
      window.removeEventListener("drop", drop);
    };
  }, [open]);
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (next) return;
        // Дархост аллакай рафтааст: равзана танҳо пинҳон мешавад.
        if (phase === "saving") useReelCreate.setState({ open: false });
        else if (unsaved) useReelCreate.setState({ closing: true });
        else resetReel();
      }}
    >
      <DialogFrame
        onPointerDownOutside={(event) => {
          // Пахши дуюми зуд баъди ивази қадам набояд равзанаро пӯшад.
          if (performance.now() - changed.current < 500) event.preventDefault();
        }}
        className={cn(
          "flex max-h-[92dvh] flex-col transition-[width] duration-200 ease-out",
          Step ? "md:w-[650px]" : "md:w-[400px]",
        )}
      >
        <Header />
        {Step ? (
          <div className="flex min-h-0 flex-1 flex-col md:h-120 md:flex-none md:flex-row">
            <ReelPreview />
            <div className="min-h-0 min-w-0 flex-1 overflow-y-auto md:border-l md:border-line">
              {problem && (
                <p
                  role="alert"
                  className="px-4 pt-4 text-sm break-words text-danger-ink"
                >
                  {t.reels.create[problem.code](problem.name, problem.limit)}
                </p>
              )}
              <Step />
            </div>
          </div>
        ) : phase !== "pick" ? (
          <SaveStep />
        ) : reading && !dirty ? (
          <div className="flex min-h-80 items-center justify-center">
            <LoaderCircle
              className="size-8 animate-spin"
              aria-label={t.posts.loading}
            />
          </div>
        ) : (
          <PickStep />
        )}
        {closing && <CloseDialog />}
      </DialogFrame>
    </Dialog>
  );
}

function Header() {
  const t = useT();
  const words = t.reels.create;
  const { phase, caption, options, remixOf, reelId, dirty, clips } =
    useReelCreate();
  const save = useSaveReel();
  const go = (next: ReelPhase) => () => useReelCreate.setState({ phase: next });
  const start = reelId
    ? words.editTitle
    : remixOf
      ? words.remixTitle
      : words.title;
  const step = {
    cut: {
      title: words.cut,
      back: () =>
        dirty ? useReelCreate.setState({ closing: true }) : resetReel(),
      next: go("sound"),
    },
    sound: { title: words.sound, back: go("cut"), next: go("details") },
    details: {
      title: words.details,
      back: go("sound"),
      next: () => save("publish"),
    },
  }[phase as string];
  return (
    <div className="grid h-11 shrink-0 grid-cols-[1fr_auto_1fr] items-center border-b border-line px-1">
      {step ? (
        <Button
          variant="ghost"
          size="icon"
          aria-label={t.common.back}
          onClick={step.back}
        >
          <ArrowLeft aria-hidden="true" />
        </Button>
      ) : (
        <span />
      )}
      <DialogTitle className="font-semibold">
        {step?.title ?? start}
      </DialogTitle>
      {step && (
        <button
          type="button"
          data-next
          className="h-11 justify-self-end rounded-lg px-3 text-sm font-semibold text-primary hover:text-primary-hover disabled:opacity-50"
          disabled={
            clipsLength(clips) > MAX_TOTAL_MS ||
            (phase === "details" &&
              (countCharacters(caption) > MAX_CAPTION ||
                Boolean(timeProblem(options.publishAt))))
          }
          // Пахши дукарата ё нигоҳ доштани Enter набояд аз қадам гузарад ва худ нашр кунад.
          onKeyDown={(event) => event.repeat && event.preventDefault()}
          onClick={(event) => event.detail < 2 && step.next()}
        >
          {phase === "details" ? words.publish : words.next}
        </button>
      )}
    </div>
  );
}

// Се роҳ: сиёҳнавис, партофтан ё давом додан.
function CloseDialog() {
  const t = useT();
  const words = t.reels.create;
  const { phase, failed, source } = useReelCreate();
  const save = useSaveReel();
  const close = () => useReelCreate.setState({ closing: false });
  const canDraft =
    source && !failed && !["uploading", "interrupted"].includes(phase);
  return (
    <Dialog open onOpenChange={(open) => !open && close()}>
      <DialogContent title={words.closeTitle} className={SMALL_DIALOG}>
        <div className="flex flex-col gap-3 p-5">
          <p className="pb-2 text-center text-sm text-muted">
            {words.closeHint}
          </p>
          {canDraft && (
            <Button
              size="profile"
              onClick={() => {
                close();
                save("draft");
              }}
            >
              {words.draft}
            </Button>
          )}
          <Button
            size="profile"
            variant="danger"
            className={DANGER}
            onClick={() => {
              cancelReel();
              resetReel();
            }}
          >
            {words.discard}
          </Button>
          <Button size="profile" variant="secondary" onClick={close}>
            {t.profile.cancel}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
