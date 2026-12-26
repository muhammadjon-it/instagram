"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { cn } from "cn";
import { ImagePlus, LoaderCircle, Pencil, Redo2, Undo2, X } from "lucide-react";
import {
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
} from "react";
import { DRAFTS, useDrafts } from "@/features/posts/create/drafts";
import { ACCEPT } from "@/features/posts/create/files";
import { MusicRow } from "@/features/posts/create/MusicPicker";
import { useFail } from "@/features/interactions/api";
import { ConfirmDialog } from "@/features/profile/ConfirmDialog";
import { Toggle } from "@/features/profile/Toggle";
import { api, sessionEnded } from "@/shared/api/client";
import { errorText } from "@/shared/i18n/errorText";
import { ListChoices } from "@/features/lists/ListChoices";
import { useT } from "@/shared/i18n/LocaleProvider";
import { Button } from "@/shared/ui/button";
import { Dialog, DialogContent } from "@/shared/ui/dialog";
import { showToast } from "@/shared/ui/toast";
import {
  refreshStories,
  useCloseFriends,
  type Audience,
  type ElementInput,
  type Story,
} from "./api";
import { CloseFriendsDialog } from "./CloseFriends";
import {
  chooseFile,
  chooseLayout,
  moveElement,
  publishStory,
  redo,
  removeElement,
  resetComposer,
  saveElement,
  saveStoryEdit,
  setBoomerang,
  undo,
  useComposer,
  type Placed,
} from "./composerStore";
import { DrawBoard, drawOf, Strokes } from "./Drawing";
import { ElementEditor } from "./ElementEditor";
import { ElementPreview } from "./ElementView";
import { FailedActions } from "./StoryBar";
import {
  ElementArea,
  placeOf,
  PostCardInStory,
  StoryFrame,
} from "./StoryFrame";
import { StickerPicker } from "./Stickers";
import { ColorRow } from "./TextStyle";
import { deleteDraft, openStoryDraft, saveStoryDraft } from "./storyDraft";

const MAX_MENTIONS = 10;
export type Editing = {
  key: string | null;
  kind: Exclude<ElementInput["kind"], "STICKER" | "DRAW">;
};

// Дар AppShell меистад: гузариш ба саҳифаи дигар файл ва элементҳоро гум намекунад.
export function Composer() {
  const t = useT();
  const words = t.stories.create;
  const { open, closing, phase, file, post, elements, editId } = useComposer();
  const setClosing = (value: boolean) =>
    useComposer.setState({ closing: value });
  const client = useQueryClient();
  const fail = useFail();
  const [saving, setSaving] = useState(false);
  const saveDraft = async () => {
    setSaving(true);
    try {
      await saveStoryDraft();
      resetComposer();
      showToast(t.extras.draftSaved);
      client.invalidateQueries({ queryKey: DRAFTS });
    } catch (error) {
      fail(error as never);
    }
    setSaving(false);
  };
  const unsaved = Boolean(file || elements.length) && phase !== "processing";
  useEffect(() => {
    if (!unsaved) return;
    const warn = (event: BeforeUnloadEvent) =>
      !sessionEnded() && event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [unsaved]);
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (next) return;
        // Дархост аллакай рафтааст: танҳо пинҳон мешавад, дар хато бармегардад.
        if (phase === "creating") useComposer.setState({ open: false });
        else if (unsaved) setClosing(true);
        else resetComposer();
      }}
    >
      <DialogContent
        title={editId ? t.storyExtras.editTitle : words.title}
        className={
          file || post || editId
            ? "md:w-[min(820px,calc(100vw-48px))]"
            : "md:w-[440px]"
        }
      >
        {phase === "processing" ? (
          <Processing />
        ) : file || post || editId ? (
          <Workspace />
        ) : (
          <Choose />
        )}
        {closing && (
          <ConfirmDialog
            title={words.closeTitle}
            text={words.closeHint}
            action={words.discard}
            danger
            pending={false}
            onClose={() => setClosing(false)}
            onConfirm={resetComposer}
            extra={
              Boolean(file) &&
              !editId && {
                label: t.extras.saveDraft,
                pending: saving,
                run: saveDraft,
              }
            }
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

function Choose() {
  const t = useT();
  const words = t.stories.create;
  const input = useRef<HTMLInputElement>(null);
  const photos = useRef<HTMLInputElement>(null);
  const layout = async (files: File[]) => {
    if (files.length && !(await chooseLayout(files)))
      showToast(t.storyExtras.layoutError, "error");
  };
  const { reading, problem } = useComposer();
  return (
    <div
      className="flex min-h-80 flex-col items-center justify-center gap-5 p-6 text-center"
      onDragOver={(event) => event.preventDefault()}
      onDrop={(event) => {
        event.preventDefault();
        const files = [...event.dataTransfer.files];
        if (files.length > 1) layout(files);
        else chooseFile(files[0]);
      }}
    >
      <input
        ref={input}
        type="file"
        hidden
        accept={ACCEPT}
        onChange={(event) => {
          chooseFile(event.target.files?.[0]);
          event.target.value = "";
        }}
      />
      <ImagePlus className="size-16" strokeWidth={1.2} aria-hidden="true" />
      <p className="text-sm text-muted">{words.hint}</p>
      {problem && (
        <p
          role="alert"
          className="max-w-full text-sm break-words text-danger-ink"
        >
          {problem.code === "duration"
            ? words.duration(problem.name)
            : t.posts.create[problem.code](problem.name, problem.limit)}
        </p>
      )}
      <Button
        size="profile"
        pending={reading}
        onClick={() => input.current?.click()}
      >
        {words.choose}
      </Button>
      <input
        ref={photos}
        type="file"
        hidden
        multiple
        data-layout
        accept="image/jpeg,image/png,image/webp"
        onChange={(event) => {
          layout([...(event.target.files ?? [])]);
          event.target.value = "";
        }}
      />
      <Button
        variant="secondary"
        disabled={reading}
        onClick={() => photos.current?.click()}
      >
        {t.storyExtras.layout}
      </Button>
      <StoryDrafts />
    </div>
  );
}

function Workspace() {
  const t = useT();
  const words = t.stories.create;
  const client = useQueryClient();
  const {
    file,
    post,
    elements,
    phase,
    progress,
    error,
    audience,
    listId,
    aiLabel,
    music,
    past,
    future,
    boomerang,
    editId,
  } = useComposer();
  const [pen, setPen] = useState<{ color: string; width: number } | null>(null);
  const drawing = drawOf(elements);
  const [editing, setEditing] = useState<Editing | null>(null);
  const [filling, setFilling] = useState(false);
  const friends = useCloseFriends("members");
  const area = useRef<HTMLDivElement>(null);
  const busy = phase !== "edit";
  const isClose = audience === "CLOSE_FRIENDS";
  const noFriends = isClose && friends.data?.pages[0].accounts.length === 0;
  const has = (kind: ElementInput["kind"]) =>
    elements.filter(({ element }) => element.kind === kind).length;
  const percent = Math.floor(progress * 100);
  const labelOf = (kind: ElementInput["kind"]) => labelText(t, kind);
  return (
    <div className="flex flex-col items-center gap-5 p-4 md:flex-row md:items-start md:p-6">
      <section
        aria-label={words.preview}
        className="w-[min(100%,calc(52dvh*9/16))] shrink-0 md:sticky md:top-6 md:w-[min(360px,calc(72dvh*9/16))]"
      >
        <StoryFrame className="rounded-xl">
          {file && (
            <div className="absolute inset-0">
              {file.isVideo ? (
                <video
                  src={file.url}
                  muted
                  loop
                  autoPlay
                  playsInline
                  className="size-full object-contain"
                />
              ) : (
                <img
                  src={file.url}
                  alt={file.file.name}
                  // Вагарна браузер ҳангоми кашидани элемент худи аксро мекашад.
                  draggable={false}
                  className="size-full object-contain"
                />
              )}
            </div>
          )}
          {post && (
            <div className="absolute inset-0 flex items-center justify-center">
              <PostCardInStory
                post={{ ...post, media: post.media[0] ?? null }}
              />
            </div>
          )}
          {drawing && <Strokes strokes={drawing.element.strokes} />}
          {pen && <DrawBoard {...pen} />}
          <ElementArea ref={area}>
            {elements
              .filter(({ element }) => element.kind !== "DRAW")
              .map((item) => (
                <Movable
                  key={item.key}
                  item={item}
                  area={area}
                  disabled={busy}
                  onOpen={() =>
                    setEditing({
                      key: item.key,
                      kind: item.element.kind as Editing["kind"],
                    })
                  }
                />
              ))}
          </ElementArea>
        </StoryFrame>
      </section>

      <div className="flex w-full min-w-0 flex-1 flex-col gap-5">
        {editing ? (
          <ElementEditor
            key={editing.key ?? editing.kind}
            editing={editing}
            onClose={() => setEditing(null)}
          />
        ) : (
          <>
            <fieldset disabled={busy} className="flex min-w-0 flex-col gap-3">
              <legend className="pb-2 font-semibold">{words.elements}</legend>
              <div className="flex flex-wrap gap-2">
                {(
                  [
                    "TEXT",
                    "POLL",
                    "QUIZ",
                    "QUESTION",
                    "SLIDER",
                    "COUNTDOWN",
                    "ADD_YOURS",
                    "LINK",
                    "MENTION",
                  ] as const
                ).map((kind) => (
                  <Button
                    key={kind}
                    variant="secondary"
                    className="h-11"
                    disabled={
                      has(kind) >=
                      (kind === "MENTION" || kind === "TEXT" ? MAX_MENTIONS : 1)
                    }
                    onClick={() => setEditing({ key: null, kind })}
                  >
                    {labelOf(kind)}
                  </Button>
                ))}
              </div>
              <DrawTools pen={pen} onChange={setPen} />
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  disabled={!past.length}
                  onClick={undo}
                >
                  <Undo2 className="size-4" aria-hidden="true" />
                  {t.storyExtras.undo}
                </Button>
                <Button
                  variant="outline"
                  disabled={!future.length}
                  onClick={redo}
                >
                  <Redo2 className="size-4" aria-hidden="true" />
                  {t.storyExtras.redo}
                </Button>
              </div>
              {has("MENTION") >= MAX_MENTIONS && (
                <p className="text-sm text-muted">{words.mentionLimit}</p>
              )}
              {elements.length > 0 && (
                <>
                  <p id="story-move" className="text-sm text-muted">
                    {words.move}
                  </p>
                  <ul className="flex flex-col">
                    {elements.map(({ key, element }) => (
                      <li key={key} className="flex items-center gap-1">
                        <span className="min-w-0 flex-1 truncate text-sm">
                          <span className="font-semibold">
                            {labelOf(element.kind)}
                          </span>{" "}
                          {nameOf(element)}
                        </span>
                        {element.kind === "STICKER" && (
                          <input
                            type="range"
                            min={0.5}
                            max={3}
                            step={0.1}
                            value={element.scale}
                            aria-label={t.extras.stickerSize}
                            className="h-11 w-24"
                            onChange={(event) =>
                              saveElement(key, {
                                ...element,
                                scale: Number(event.target.value),
                              })
                            }
                          />
                        )}
                        {canEdit(element) && (
                          <Button
                            variant="ghost"
                            size="icon"
                            aria-label={`${words.edit}: ${labelOf(element.kind)}`}
                            onClick={() =>
                              setEditing({
                                key,
                                kind: element.kind as Editing["kind"],
                              })
                            }
                          >
                            <Pencil className="size-5" aria-hidden="true" />
                          </Button>
                        )}
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label={`${words.removeElement}: ${labelOf(element.kind)} ${nameOf(element)}`}
                          onClick={() => removeElement(key)}
                        >
                          <X className="size-5" aria-hidden="true" />
                        </Button>
                      </li>
                    ))}
                  </ul>
                </>
              )}
              <StickerPicker
                disabled={has("STICKER") >= 10}
                onChoose={(sticker) =>
                  saveElement(null, {
                    kind: "STICKER",
                    sticker,
                    scale: 1,
                    x: 0.5,
                    y: 0.5,
                  })
                }
              />
              <MusicRow
                music={music}
                onChange={(music) => useComposer.setState({ music })}
              />
            </fieldset>

            {file?.isVideo && !editId && (
              <div>
                <Toggle
                  label={t.storyExtras.boomerang}
                  checked={boomerang}
                  disabled={busy}
                  onChange={setBoomerang}
                />
                <p className="text-xs text-muted">
                  {t.storyExtras.boomerangHint}
                </p>
              </div>
            )}

            {!editId && (
              <Toggle
                label={t.options.ai}
                checked={aiLabel}
                disabled={busy}
                onChange={(aiLabel) => useComposer.setState({ aiLabel })}
              />
            )}

            <fieldset
              disabled={busy}
              hidden={Boolean(editId)}
              className="flex min-w-0 flex-col [&[hidden]]:hidden"
            >
              <legend className="pb-1 font-semibold">{words.audience}</legend>
              {(
                [
                  ["ALL", t.stories.everyone],
                  ["CLOSE_FRIENDS", t.stories.closeFriends],
                ] as [Audience, string][]
              ).map(([value, label]) => (
                <label
                  key={value}
                  className="flex min-h-11 cursor-pointer items-center gap-3 text-sm"
                >
                  <input
                    type="radio"
                    name="audience"
                    checked={audience === value}
                    onChange={() =>
                      useComposer.setState({ audience: value, listId: null })
                    }
                    className="size-5 accent-primary"
                  />
                  {label}
                </label>
              ))}
              <ListChoices
                name="audience"
                value={listId}
                onChoose={(id) =>
                  useComposer.setState({ audience: "LIST", listId: id })
                }
              />
              {isClose && (
                <div className="flex flex-wrap items-center gap-2 text-sm">
                  {noFriends && <p role="alert">{words.emptyFriends}</p>}
                  <Button variant="outline" onClick={() => setFilling(true)}>
                    {words.fillFriends}
                  </Button>
                </div>
              )}
            </fieldset>

            {busy ? (
              <div className="flex flex-col gap-2 text-sm">
                <p role="status">
                  {phase === "creating" ? words.creating : words.uploading}
                </p>
                <div
                  role="progressbar"
                  aria-label={words.uploading}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={post ? 100 : percent}
                  className="h-2 overflow-hidden rounded-full bg-surface"
                >
                  <div
                    className="h-full bg-primary"
                    style={{ width: `${post ? 100 : percent}%` }}
                  />
                </div>
              </div>
            ) : (
              <>
                {error && (
                  <p role="alert" className="text-sm text-danger-ink">
                    {words.failed}: {errorText(t, error)}
                  </p>
                )}
                <Button
                  size="profile"
                  disabled={noFriends && !editId}
                  onClick={() =>
                    editId
                      ? saveStoryEdit(client, () =>
                          showToast(t.storyExtras.edited),
                        )
                      : publishStory(client, () => showToast(words.done))
                  }
                >
                  {error
                    ? t.common.retry
                    : editId
                      ? t.storyExtras.saveEdit
                      : words.publish}
                </Button>
              </>
            )}
          </>
        )}
      </div>
      {filling && <CloseFriendsDialog onClose={() => setFilling(false)} />}
    </div>
  );
}

function DrawTools({
  pen,
  onChange,
}: {
  pen: { color: string; width: number } | null;
  onChange: (pen: { color: string; width: number } | null) => void;
}) {
  const words = useT().storyExtras;
  return (
    <div className="flex flex-col gap-2">
      <Button
        variant={pen ? "primary" : "secondary"}
        className="h-11 self-start"
        aria-pressed={Boolean(pen)}
        onClick={() => onChange(pen ? null : { color: "#ffffff", width: 0.02 })}
      >
        {pen ? words.drawDone : words.draw}
      </Button>
      {pen && (
        <>
          <p className="text-sm text-muted">{words.drawHint}</p>
          <ColorRow
            label={words.color}
            value={pen.color}
            onChange={(color) => color && onChange({ ...pen, color })}
          />
          <label className="flex items-center gap-3 text-sm">
            {words.pen}
            <input
              type="range"
              min={0.005}
              max={0.08}
              step={0.005}
              value={pen.width}
              className="h-11 flex-1"
              onChange={(event) =>
                onChange({ ...pen, width: Number(event.target.value) })
              }
            />
          </label>
        </>
      )}
    </div>
  );
}

function StoryDrafts() {
  const t = useT();
  const client = useQueryClient();
  const fail = useFail();
  const { data } = useDrafts("STORY");
  if (!data?.length) return null;
  return (
    <ul aria-label={t.extras.drafts} className="flex flex-wrap gap-2">
      {data.map((draft, index) => (
        <li key={draft.id} className="flex items-center">
          <Button
            variant="secondary"
            onClick={() => openStoryDraft(draft).catch(fail)}
          >
            {t.extras.openDraft(index + 1)}
          </Button>
          <Button
            variant="ghost"
            size="icon"
            aria-label={t.extras.removeDraft(index + 1)}
            onClick={() =>
              deleteDraft(draft.id).then(
                () => client.invalidateQueries({ queryKey: DRAFTS }),
                fail,
              )
            }
          >
            <X className="size-4" aria-hidden="true" />
          </Button>
        </li>
      ))}
    </ul>
  );
}

function nameOf(element: ElementInput) {
  switch (element.kind) {
    case "STICKER":
      return element.sticker;
    case "MENTION":
      return `@${element.username}`;
    case "LINK":
      return element.text ?? element.url;
    case "SLIDER":
      return `${element.emoji} ${element.question ?? ""}`;
    case "TEXT":
      return element.text;
    case "COUNTDOWN":
      return element.name;
    case "ADD_YOURS":
      return element.prompt;
    case "DRAW":
      return "";
    default:
      return element.question ?? "";
  }
}
const labelText = (
  t: ReturnType<typeof useT>,
  kind: ElementInput["kind"],
): string => {
  switch (kind) {
    case "STICKER":
      return t.extras.sticker;
    case "QUIZ":
    case "COUNTDOWN":
    case "ADD_YOURS":
    case "TEXT":
    case "DRAW":
      return t.storyExtras.kinds[kind];
    default:
      return t.stories.create[kind];
  }
};
// Мавзӯи занҷири мавҷуд иваз намешавад.
const canEdit = (element: ElementInput) =>
  !["MENTION", "STICKER", "DRAW"].includes(element.kind) &&
  !(element.kind === "ADD_YOURS" && element.chainId);

const STEP = 0.05;
// Элементро бо муш ё ангушт мекашанд, бо тирчаҳо мегузаронанд; Enter таҳрир, Delete хориҷ (008-AC11).
function Movable({
  item: { key, element },
  area,
  disabled,
  onOpen,
}: {
  item: Placed;
  area: React.RefObject<HTMLDivElement | null>;
  disabled: boolean;
  onOpen: () => void;
}) {
  const t = useT();
  const from = useRef<{
    pointerX: number;
    pointerY: number;
    x: number;
    y: number;
    moved: boolean;
  } | null>(null);
  const edit = () => canEdit(element) && onOpen();
  const move = (event: PointerEvent<HTMLElement>) => {
    const start = from.current;
    const box = area.current?.getBoundingClientRect();
    if (!start || !box) return;
    const own = event.currentTarget.getBoundingClientRect();
    const dx = event.clientX - start.pointerX;
    const dy = event.clientY - start.pointerY;
    if (Math.hypot(dx, dy) > 4) start.moved = true;
    if (!start.moved) return;
    // Ҷойи озод: паҳнои майдон бе паҳнои худи элемент.
    const share = (delta: number, free: number) =>
      free > 1 ? delta / free : 0;
    moveElement(
      key,
      start.x + share(dx, box.width - own.width),
      start.y + share(dy, box.height - own.height),
    );
  };
  const onKeyDown = (event: KeyboardEvent) => {
    const steps: Record<string, [number, number]> = {
      ArrowLeft: [-STEP, 0],
      ArrowRight: [STEP, 0],
      ArrowUp: [0, -STEP],
      ArrowDown: [0, STEP],
    };
    const step = steps[event.key];
    if (step) moveElement(key, element.x + step[0], element.y + step[1]);
    else if (event.key === "Delete") removeElement(key);
    else if (event.key === "Enter" || event.key === " ") edit();
    else return;
    event.preventDefault();
  };
  return (
    <div
      role="button"
      tabIndex={disabled ? -1 : 0}
      aria-disabled={disabled}
      aria-label={`${labelText(t, element.kind)} ${nameOf(element)}`}
      aria-describedby="story-move"
      data-element={element.kind}
      className={cn(
        "absolute touch-none rounded-[4cqw] select-none",
        disabled ? "pointer-events-none" : "cursor-move",
      )}
      style={placeOf(element)}
      onKeyDown={disabled ? undefined : onKeyDown}
      onPointerDown={(event) => {
        event.currentTarget.setPointerCapture(event.pointerId);
        from.current = {
          pointerX: event.clientX,
          pointerY: event.clientY,
          x: element.x,
          y: element.y,
          moved: false,
        };
      }}
      onPointerMove={move}
      onPointerUp={() => {
        if (from.current && !from.current.moved) edit();
        from.current = null;
      }}
      onPointerCancel={() => (from.current = null)}
    >
      <ElementPreview element={element} />
    </div>
  );
}

function Processing() {
  const t = useT();
  const words = t.stories.create;
  const client = useQueryClient();
  const id = useComposer((state) => state.storyId);
  const { data: story } = useQuery({
    queryKey: ["story-state", id],
    queryFn: () => api<Story>(`/stories/${id}`),
    refetchInterval: ({ state }) =>
      state.data && state.data.state !== "PROCESSING" ? false : 1000,
    staleTime: 0,
    gcTime: 0,
  });
  const published = story?.state === "PUBLISHED";
  useEffect(() => {
    if (!published) return;
    refreshStories(client);
    showToast(words.done);
    resetComposer();
  }, [published, client, words]);
  const failed = story?.state === "FAILED";
  return (
    <div className="flex min-h-64 flex-col items-center justify-center gap-4 p-6 text-center">
      {!failed && (
        <LoaderCircle className="size-9 animate-spin" aria-hidden="true" />
      )}
      <p role="status">{failed ? words.failed : words.processing}</p>
      {failed && (
        <div className="flex flex-wrap justify-center gap-2">
          <Retrying story={story} />
        </div>
      )}
    </div>
  );
}
const Retrying = ({ story }: { story: Story }) => {
  const client = useQueryClient();
  return (
    <FailedActions
      story={story}
      onRetried={() =>
        client.invalidateQueries({ queryKey: ["story-state", story.id] })
      }
      onDeleted={resetComposer}
    />
  );
};
