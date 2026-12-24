"use client";

import { ImagePlus } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { ConfirmDialog } from "@/features/profile/ConfirmDialog";
import { sessionEnded } from "@/shared/api/client";
import { useT } from "@/shared/i18n/LocaleProvider";
import { Button } from "@/shared/ui/button";
import { Dialog, DialogContent } from "@/shared/ui/dialog";
import { CaptionStep } from "./CaptionStep";
import { addFiles, forgetCaption, resetCreate, useCreate } from "./createStore";
import { CropStep } from "./CropStep";
import { ACCEPT } from "./files";
import { PublishStep } from "./PublishStep";
import { Thumbnails } from "./Thumbnails";
import { cancelUpload } from "./usePublish";

// Дар AppShell меистад: гузариш ба саҳифаи дигар файлҳои интихобшударо гум намекунад.
export function CreateDialog() {
  const t = useT();
  const { open, phase, items } = useCreate();
  const [confirm, setConfirm] = useState(false);
  // Баъди сар шудани сохтани пост чизе гум намешавад.
  const unsaved =
    items.length > 0 &&
    ["edit", "caption", "uploading", "interrupted"].includes(phase);
  useEffect(() => {
    if (!unsaved) return;
    const warn = (event: BeforeUnloadEvent) =>
      !sessionEnded() && event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [unsaved]);
  const step =
    phase === "edit" ? (
      <EditStep />
    ) : phase === "caption" ? (
      <CaptionStep />
    ) : (
      <PublishStep />
    );
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (next) return;
        if (unsaved) setConfirm(true);
        else resetCreate();
      }}
    >
      <DialogContent title={t.posts.create.title}>
        <div className="p-4 md:min-h-[480px]">{step}</div>
        {confirm && (
          <ConfirmDialog
            title={t.posts.create.closeTitle}
            text={t.posts.create.closeHint}
            action={t.posts.create.discard}
            danger
            pending={false}
            onClose={() => setConfirm(false)}
            onConfirm={() => {
              cancelUpload();
              forgetCaption();
              resetCreate();
              setConfirm(false);
            }}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

function EditStep() {
  const t = useT();
  const { items, reading } = useCreate();
  const input = useRef<HTMLInputElement>(null);
  const choose = () => input.current?.click();
  return (
    <div
      className="flex min-h-80 flex-col gap-4"
      onDragOver={(event) => event.preventDefault()}
      onDrop={(event) => {
        event.preventDefault();
        addFiles([...event.dataTransfer.files]);
      }}
    >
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
          <Button
            size="profile"
            disabled={reading}
            onClick={() => useCreate.setState({ phase: "caption" })}
          >
            {t.posts.create.next}
          </Button>
        </>
      ) : (
        <div className="flex flex-1 flex-col items-center justify-center gap-5 text-center">
          <ImagePlus className="size-16" strokeWidth={1} aria-hidden />
          <p className="text-lg max-md:hidden">{t.posts.create.drop}</p>
          <Button size="profile" pending={reading} onClick={choose}>
            {t.posts.create.choose}
          </Button>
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
    <div role="alert" className="text-sm break-words text-danger-ink">
      {problems.map(({ name, code, limit }, index) => (
        <p key={index}>{t.posts.create[code](name, limit)}</p>
      ))}
      {tooMany && <p>{t.posts.create.tooMany}</p>}
    </div>
  );
}
