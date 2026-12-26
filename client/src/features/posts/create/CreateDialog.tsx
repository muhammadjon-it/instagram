"use client";

import { cn } from "cn";
import { ArrowLeft } from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { ConfirmDialog } from "@/features/profile/ConfirmDialog";
import { sessionEnded } from "@/shared/api/client";
import { useT } from "@/shared/i18n/LocaleProvider";
import { Button } from "@/shared/ui/button";
import { Dialog, DialogFrame, DialogTitle } from "@/shared/ui/dialog";
import { countCharacters, MAX_CAPTION } from "../captionText";
import { timeProblem } from "../options/values";
import { usePublishedRefresh } from "../PendingPosts";
import { useQueryClient } from "@tanstack/react-query";
import { useFail } from "@/features/interactions/api";
import { showToast } from "@/shared/ui/toast";
import { DraftList, DRAFTS, savePostDraft } from "./drafts";
import { CaptionStep } from "./CaptionStep";
import {
  addFiles,
  forgetCaption,
  resetCreate,
  useCreate,
  type Phase,
} from "./createStore";
import { CropStep } from "./CropStep";
import { ACCEPT } from "./files";
import { FilterStep } from "./FilterStep";
import { PublishStep } from "./PublishStep";
import { Thumbnails } from "./Thumbnails";
import { cancelUpload, usePublish } from "./usePublish";

// Дар AppShell меистад: гузариш ба саҳифаи дигар файлҳои интихобшударо гум намекунад.
export function CreateDialog() {
  const t = useT();
  const { open, closing, phase, items } = useCreate();
  usePublishedRefresh();
  const client = useQueryClient();
  const fail = useFail();
  const [saving, setSaving] = useState(false);
  const saveDraft = async () => {
    setSaving(true);
    try {
      await savePostDraft();
      forgetCaption();
      resetCreate();
      showToast(t.extras.draftSaved);
      client.invalidateQueries({ queryKey: DRAFTS });
    } catch (error) {
      fail(error as never);
    }
    setSaving(false);
  };
  // Баъди иваз шудани қадам равзана хурд мешавад: пахши дуюми зуд ба фон меафтад ва набояд онро пӯшад.
  const changed = useRef(0);
  useLayoutEffect(() => {
    changed.current = performance.now();
  }, [phase]);
  const setClosing = (value: boolean) => useCreate.setState({ closing: value });
  // То сохта шудани пост ҳама чиз танҳо дар ҳамин ҷо аст.
  const unsaved = items.length > 0 && phase !== "processing";
  useEffect(() => {
    if (!unsaved) return;
    const warn = (event: BeforeUnloadEvent) =>
      !sessionEnded() && event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [unsaved]);
  // Файлро ба ҳар ҷойи равзана партофтан мумкин аст, браузер онро худаш намекушояд.
  useEffect(() => {
    if (!open) return;
    // Кашидани матн дар тавсиф кори худи браузер аст.
    const hasFiles = (event: DragEvent) =>
      event.dataTransfer?.types.includes("Files");
    const over = (event: DragEvent) => {
      if (hasFiles(event)) event.preventDefault();
    };
    const drop = (event: DragEvent) => {
      if (!hasFiles(event)) return;
      event.preventDefault();
      const { phase, closing } = useCreate.getState();
      if (phase === "edit" && !closing)
        addFiles([...(event.dataTransfer?.files ?? [])]);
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
        // Дархост аллакай рафтааст: танҳо пинҳон мешавад, дар хато бо файлҳо бармегардад.
        if (phase === "creating") useCreate.setState({ open: false });
        else if (unsaved) setClosing(true);
        else resetCreate();
      }}
    >
      <DialogFrame
        onPointerDownOutside={(event) => {
          if (performance.now() - changed.current < 500) event.preventDefault();
        }}
        className={cn(
          "flex max-h-[88dvh] flex-col transition-[width] duration-200 ease-out",
          phase === "filter" || phase === "caption"
            ? "md:w-[706px]"
            : "md:w-[366px]",
        )}
      >
        <Header />
        {phase === "edit" ? (
          <EditStep />
        ) : phase === "filter" ? (
          <FilterStep />
        ) : phase === "caption" ? (
          <CaptionStep />
        ) : (
          <PublishStep />
        )}
        {closing && (
          <ConfirmDialog
            title={t.posts.create.closeTitle}
            text={t.posts.create.closeHint}
            action={t.posts.create.discard}
            danger
            pending={false}
            onClose={() => setClosing(false)}
            extra={
              (phase === "edit" ||
                phase === "filter" ||
                phase === "caption") && {
                label: t.extras.saveDraft,
                pending: saving,
                run: saveDraft,
              }
            }
            onConfirm={() => {
              cancelUpload();
              forgetCaption();
              resetCreate();
            }}
          />
        )}
      </DialogFrame>
    </Dialog>
  );
}

// Мисли Instagram: бозгашт дар чап, номи қадам дар марказ, «Давом» ё «Нашр» дар рост.
function Header() {
  const t = useT();
  const { phase, items, reading, caption, options } = useCreate();
  const publish = usePublish();
  const words = t.posts.create;
  const go = (next: Phase) => () => useCreate.setState({ phase: next });
  const step = {
    edit: {
      title: words.crop,
      back: () => useCreate.setState({ closing: true }),
      next: go("filter"),
    },
    filter: { title: words.look, back: go("edit"), next: go("caption") },
    caption: { title: words.title, back: go("filter"), next: publish },
  }[phase as string];
  const steps = items.length > 0 && step;
  return (
    <div className="grid h-11 shrink-0 grid-cols-[1fr_auto_1fr] items-center border-b border-line px-1">
      {steps ? (
        <Button
          variant="ghost"
          size="icon"
          aria-label={t.common.back}
          onClick={steps.back}
        >
          <ArrowLeft aria-hidden="true" />
        </Button>
      ) : (
        <span />
      )}
      <DialogTitle className="font-semibold">
        {steps ? steps.title : words.title}
      </DialogTitle>
      {steps && (
        <button
          type="button"
          data-next
          className="h-11 justify-self-end rounded-lg px-3 text-sm font-semibold text-primary hover:text-primary-hover disabled:opacity-50"
          disabled={
            reading ||
            (phase === "caption" &&
              (countCharacters(caption) > MAX_CAPTION ||
                Boolean(timeProblem(options.publishAt))))
          }
          // Пахши дукарата ё нигоҳ доштани Enter набояд аз қадам гузарад ва худ нашр кунад.
          onKeyDown={(event) => event.repeat && event.preventDefault()}
          onClick={(event) => event.detail < 2 && steps.next()}
        >
          {phase === "caption" ? words.publish : words.next}
        </button>
      )}
    </div>
  );
}

function EditStep() {
  const t = useT();
  const { items, reading } = useCreate();
  const input = useRef<HTMLInputElement>(null);
  const choose = () => input.current?.click();
  return (
    <div className="flex min-h-80 flex-col gap-2 overflow-y-auto md:min-h-[366px]">
      <input
        ref={input}
        type="file"
        multiple
        hidden
        accept={ACCEPT}
        onChange={(event) => {
          addFiles([...(event.target.files ?? [])]);
          event.target.value = "";
        }}
      />
      <Problems />
      {items.length ? (
        <>
          <CropStep />
          <Thumbnails onAdd={choose} />
        </>
      ) : (
        <div className="flex flex-1 flex-col items-center justify-center gap-5 p-6 text-center">
          <MediaArt />
          <p className="text-xl font-bold max-md:hidden">
            {t.posts.create.drop}
          </p>
          <Button pending={reading} onClick={choose}>
            {t.posts.create.choose}
          </Button>
          <DraftList />
        </div>
      )}
    </div>
  );
}

function Problems() {
  const t = useT();
  const { problems, tooMany } = useCreate();
  if (!problems.length && !tooMany) return null;
  return (
    <div role="alert" className="px-4 pt-3 text-sm break-words text-danger-ink">
      {problems.map(({ name, code, limit }, index) => (
        <p key={index}>{t.posts.create[code](name, limit)}</p>
      ))}
      {tooMany && <p>{t.posts.create.tooMany}</p>}
    </div>
  );
}

// Тасвири худамон ба ҷойи расми Instagram: акс ва видео.
const MediaArt = () => (
  <svg
    viewBox="0 0 96 76"
    className="h-19 w-24 fill-none stroke-current"
    strokeWidth="2.4"
    strokeLinejoin="round"
    strokeLinecap="round"
    aria-hidden="true"
  >
    <path d="M40 58H16A10 10 0 0 1 6 48V14A10 10 0 0 1 16 4h34a10 10 0 0 1 10 9" />
    <circle cx="18" cy="17" r="4.5" />
    <path d="m7 47 13-13a5 5 0 0 1 7 0l12 12" />
    <rect x="40" y="20" width="50" height="50" rx="10" />
    <path d="M58 35.5v19a2 2 0 0 0 3 1.7l15.500-9.500a2 2 0 0 0 0-3.400L61 33.800a2 2 0 0 0-3 1.700z" />
  </svg>
);
