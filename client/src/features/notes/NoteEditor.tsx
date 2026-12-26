"use client";

import { useQuery } from "@tanstack/react-query";
import { cn } from "cn";
import {
  Check,
  ChevronRight,
  List,
  MapPin,
  Music,
  Palette,
  Star,
  Users,
  X,
} from "lucide-react";
import { Dialog } from "radix-ui";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useMe } from "@/features/auth/session";
import { useDebounced } from "@/features/interactions/AccountPicker";
import { usePeopleLists } from "@/features/lists/api";
import type { Audio } from "@/features/posts/api";
import { Toggle } from "@/features/profile/Toggle";
import { stopAudio, toggleAudio } from "@/features/reels/audioPlayer";
import { STICKERS } from "@/features/stories/Stickers";
import { api } from "@/shared/api/client";
import { useT } from "@/shared/i18n/LocaleProvider";
import { Avatar } from "@/shared/ui/Avatar";
import { Button } from "@/shared/ui/button";
import { returnFocus } from "@/shared/ui/returnFocus";
import { showToast } from "@/shared/ui/toast";
import {
  countCharacters,
  MAX_NOTE,
  useSaveNote,
  type NoteAudience,
} from "./api";
import { MusicSheet } from "./MusicSheet";
import { COLORS, MusicLine, PlaceLine, type NoteColor } from "./NoteContent";
import { SearchField, Sheet, SheetRoot } from "./Sheet";

type Panel = "music" | "place" | "sticker" | "color" | "audience";

// Экрани навиштан, мисли барномаи Instagram: бо намуди интихобшуда, дар компютер 390×844 дар марказ (013-AC13).
export function NoteEditor({ onClose }: { onClose: () => void }) {
  const t = useT();
  const me = useMe();
  const save = useSaveNote();
  const field = useRef<HTMLTextAreaElement>(null);
  const [root, setRoot] = useState<HTMLElement | null>(null);
  const [panel, setPanel] = useState<Panel | null>(null);
  const [text, setText] = useState("");
  const [audio, setAudio] = useState<Audio | null>(null);
  const [place, setPlace] = useState<string | null>(null);
  const [sticker, setSticker] = useState<string | null>(null);
  const [color, setColor] = useState<NoteColor | null>(null);
  const [audience, setAudience] = useState<NoteAudience>("FRIENDS");
  // Рӯйхати худӣ (R-179) ва иҷозати шарҳ (R-178)
  const lists = usePeopleLists().data?.lists ?? [];
  const [listId, setListId] = useState<string | null>(null);
  const list = lists.find((one) => one.id === listId);
  const [commentsOn, setCommentsOn] = useState(false);
  useEffect(() => stopAudio, []);
  const count = countCharacters(text.trim());
  const ready =
    count <= MAX_NOTE && (count > 0 || Boolean(audio || place || sticker));
  const close = useCallback(() => setPanel(null), []);
  const share = () =>
    save.mutate(
      {
        body: text.trim(),
        audience,
        listId: listId ?? undefined,
        commentsOn,
        audioId: audio?.id,
        place: place ?? undefined,
        sticker: sticker ?? undefined,
        color: color ?? undefined,
      },
      {
        onSuccess() {
          showToast(t.notes.shared);
          onClose();
        },
      },
    );
  return (
    <Dialog.Root open onOpenChange={(open) => !open && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/80" />
        <Dialog.Content
          ref={setRoot}
          aria-describedby={undefined}
          onOpenAutoFocus={(event) => {
            event.preventDefault();
            field.current?.focus();
          }}
          onCloseAutoFocus={returnFocus}
          className="fixed inset-0 z-50 m-auto overflow-hidden bg-bg text-sm text-ink outline-none md:h-[min(844px,100dvh)] md:w-[390px] md:rounded-[40px]"
        >
          <SheetRoot value={root}>
            <Dialog.Title className="sr-only">{t.notes.new}</Dialog.Title>
            <form
              className="flex h-full flex-col"
              onSubmit={(event) => {
                event.preventDefault();
                if (ready && !save.isPending) share();
              }}
            >
              <header className="flex h-17 shrink-0 items-center px-1">
                <Dialog.Close
                  aria-label={t.common.close}
                  className="flex size-12 items-center justify-center"
                >
                  <X className="size-7" aria-hidden="true" />
                </Dialog.Close>
              </header>
              <div className="flex min-h-0 flex-1 flex-col items-center overflow-y-auto px-6 pt-[22dvh]">
                <div className="flex flex-col items-center">
                  <label
                    className={cn(
                      "relative z-10 flex max-w-56 min-w-26 cursor-text flex-col items-center gap-0.5 rounded-[28px] px-3 py-2.5 text-center",
                      color ? COLORS[color] : "bg-secondary",
                    )}
                  >
                    {sticker && (
                      <img
                        src={`/stickers/${sticker}.svg`}
                        alt={t.notes.sticker}
                        className="size-14"
                      />
                    )}
                    {audio && (
                      <span className="max-w-full text-xs">
                        <MusicLine audio={audio} />
                      </span>
                    )}
                    <textarea
                      ref={field}
                      rows={1}
                      value={text}
                      aria-label={t.notes.text}
                      aria-invalid={count > MAX_NOTE || undefined}
                      placeholder={t.notes.vibe}
                      onChange={(event) =>
                        setText(event.target.value.replace(/\n/g, " "))
                      }
                      onKeyDown={(event) => {
                        if (
                          event.key !== "Enter" ||
                          event.nativeEvent.isComposing
                        )
                          return;
                        event.preventDefault();
                        event.currentTarget.form?.requestSubmit();
                      }}
                      className={cn(
                        "field-sizing-content max-w-full resize-none overflow-hidden bg-transparent text-center text-[17px] leading-5 caret-current outline-none",
                        text ? "min-w-10" : "w-21",
                        color
                          ? "placeholder:text-white/70"
                          : "placeholder:text-muted",
                      )}
                    />
                    {place && (
                      <span className="max-w-full text-xs">
                        <PlaceLine place={place} />
                      </span>
                    )}
                    {/* Думчаи ҳубоб */}
                    <span
                      aria-hidden="true"
                      className={cn(
                        "absolute -bottom-1 left-5 size-3.5 rounded-full",
                        color ? COLORS[color] : "bg-secondary",
                      )}
                    />
                    <span
                      aria-hidden="true"
                      className={cn(
                        "absolute -bottom-2.5 left-7 size-1.5 rounded-full",
                        color ? COLORS[color] : "bg-secondary",
                      )}
                    />
                  </label>
                  <div className="relative -mt-4">
                    <Avatar
                      name={me.username}
                      mediaId={me.avatarMediaId}
                      className="size-21 text-3xl"
                    />
                    <button
                      type="button"
                      aria-label={t.notes.color}
                      onClick={() => setPanel("color")}
                      className="absolute -right-0.5 -bottom-0.5 flex size-7 items-center justify-center rounded-full border-2 border-line bg-bg before:absolute before:-inset-2"
                    >
                      <Palette
                        className="size-3.5 text-[#ff3b7f]"
                        aria-hidden="true"
                      />
                    </button>
                  </div>
                </div>
                <div className="flex gap-2 pt-3.5">
                  <Tool
                    label={t.notes.music}
                    active={Boolean(audio)}
                    onClick={() => setPanel("music")}
                  >
                    <Music
                      className="size-4.5 text-[#ff1f6b]"
                      strokeWidth={2.4}
                      aria-hidden="true"
                    />
                  </Tool>
                  <Tool
                    label={t.notes.place}
                    active={Boolean(place)}
                    onClick={() => setPanel("place")}
                  >
                    <MapPin
                      className="size-4.5 text-[#7c4dff]"
                      strokeWidth={2.4}
                      aria-hidden="true"
                    />
                  </Tool>
                  <Tool
                    label={t.notes.sticker}
                    active={Boolean(sticker)}
                    onClick={() => setPanel("sticker")}
                  >
                    <span
                      aria-hidden="true"
                      className="flex h-4 items-center rounded-[5px] border-2 border-[#1ed760] px-0.5 text-[8px] leading-none font-extrabold text-[#1ed760]"
                    >
                      GIF
                    </span>
                  </Tool>
                </div>
                {(audio || place || sticker) && (
                  <div className="flex flex-wrap justify-center gap-2 pt-4">
                    {audio && (
                      <Remove
                        label={t.notes.music}
                        onClick={() => {
                          stopAudio();
                          setAudio(null);
                        }}
                      />
                    )}
                    {place && (
                      <Remove
                        label={t.notes.place}
                        onClick={() => setPlace(null)}
                      />
                    )}
                    {sticker && (
                      <Remove
                        label={t.notes.sticker}
                        onClick={() => setSticker(null)}
                      />
                    )}
                  </div>
                )}
                {count > MAX_NOTE - 15 && (
                  <p
                    role="status"
                    className={cn(
                      "pt-4 text-xs",
                      count > MAX_NOTE ? "text-danger-ink" : "text-muted",
                    )}
                  >
                    {count}/{MAX_NOTE}
                  </p>
                )}
              </div>
              <footer className="flex shrink-0 items-center justify-between gap-3 px-3.5 pt-3 pb-7">
                <button
                  type="button"
                  onClick={() => setPanel("audience")}
                  className="flex min-h-11 min-w-0 items-center gap-1.5 px-2 font-semibold"
                >
                  {audience === "FRIENDS" ? (
                    <Users className="size-4 shrink-0" aria-hidden="true" />
                  ) : list ? (
                    <List className="size-4 shrink-0" aria-hidden="true" />
                  ) : (
                    <Star className="size-4 shrink-0" aria-hidden="true" />
                  )}
                  <span className="truncate">
                    {t.notes.shareWith(
                      audience === "LIST"
                        ? (list?.name ?? "")
                        : t.notes.lists[audience],
                    )}
                  </span>
                  <ChevronRight
                    className="size-4 shrink-0"
                    aria-hidden="true"
                  />
                </button>
                <Button
                  type="submit"
                  size="profile"
                  className="h-10 rounded-full px-5"
                  disabled={!ready}
                  pending={save.isPending}
                >
                  {t.notes.share}
                </Button>
              </footer>
            </form>
            {panel === "music" && (
              <MusicSheet
                onClose={close}
                onChoose={(track) => {
                  setAudio(track);
                  close();
                  // Рӯйхат ҳангоми пӯшидан садоро қатъ мекунад, пас оҳанг баъди он сар мешавад.
                  setTimeout(() => toggleAudio(track), 50);
                }}
              />
            )}
            {panel === "place" && (
              <PlaceSheet
                onClose={close}
                onChoose={(name) => {
                  setPlace(name);
                  close();
                }}
              />
            )}
            {panel === "sticker" && (
              <Sheet title={t.notes.sticker} onClose={close}>
                <div className="grid grid-cols-4 gap-2 overflow-y-auto px-3.5 pt-2 pb-8">
                  {STICKERS.map((name) => (
                    <button
                      key={name}
                      type="button"
                      aria-label={t.extras.addSticker(name)}
                      onClick={() => {
                        setSticker(name);
                        close();
                      }}
                      className="flex aspect-square items-center justify-center rounded-2xl hover:bg-ink/8"
                    >
                      <img
                        src={`/stickers/${name}.svg`}
                        alt=""
                        className="size-14"
                      />
                    </button>
                  ))}
                </div>
              </Sheet>
            )}
            {panel === "color" && (
              <Sheet title={t.notes.color} onClose={close}>
                <div className="flex justify-center gap-3 px-3.5 pt-3 pb-10">
                  {([null, ...Object.keys(COLORS)] as (NoteColor | null)[]).map(
                    (name) => (
                      <button
                        key={name ?? "none"}
                        type="button"
                        aria-label={t.notes.colors[name ?? "none"]}
                        aria-pressed={color === name}
                        onClick={() => {
                          setColor(name);
                          close();
                        }}
                        className={cn(
                          "size-11 rounded-full border-2 border-line aria-pressed:border-ink",
                          name ? COLORS[name] : "bg-secondary",
                        )}
                      />
                    ),
                  )}
                </div>
              </Sheet>
            )}
            {panel === "audience" && (
              <Sheet title={t.notes.audience} onClose={close}>
                <div
                  role="radiogroup"
                  aria-label={t.notes.audience}
                  className="min-h-0 overflow-y-auto px-3.5 pt-1"
                >
                  {[
                    {
                      value: "FRIENDS" as const,
                      id: null,
                      label: t.notes.friends,
                      Icon: Users,
                    },
                    {
                      value: "CLOSE_FRIENDS" as const,
                      id: null,
                      label: t.notes.close,
                      Icon: Star,
                    },
                    ...lists
                      .filter(({ count }) => count > 0)
                      .map(({ id, name }) => ({
                        value: "LIST" as const,
                        id,
                        label: name,
                        Icon: List,
                      })),
                  ].map(({ value, id, label, Icon }) => (
                    <button
                      key={id ?? value}
                      type="button"
                      role="radio"
                      aria-checked={audience === value && listId === id}
                      onClick={() => {
                        setAudience(value);
                        setListId(id);
                        close();
                      }}
                      className="flex min-h-14 w-full items-center gap-3 text-left text-base"
                    >
                      <Icon className="size-6 shrink-0" aria-hidden="true" />
                      <span className="min-w-0 flex-1 truncate">{label}</span>
                      {audience === value && listId === id && (
                        <Check
                          className="size-5 shrink-0 text-link"
                          aria-hidden="true"
                        />
                      )}
                    </button>
                  ))}
                </div>
                <div className="px-3.5 pb-8">
                  <Toggle
                    label={t.lists.note.comments}
                    checked={commentsOn}
                    onChange={setCommentsOn}
                  />
                </div>
              </Sheet>
            )}
          </SheetRoot>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

const Tool = ({
  label,
  active,
  onClick,
  children,
}: {
  label: string;
  active: boolean;
  onClick: () => void;
  children: ReactNode;
}) => (
  <button
    type="button"
    aria-label={label}
    onClick={onClick}
    className={cn(
      "relative flex h-7 w-9 items-center justify-center rounded-xl border before:absolute before:-inset-x-1 before:-inset-y-2",
      active ? "border-ink/60" : "border-line",
    )}
  >
    {children}
  </button>
);
function Remove({ label, onClick }: { label: string; onClick: () => void }) {
  const t = useT();
  return (
    <button
      type="button"
      aria-label={t.notes.remove(label)}
      onClick={onClick}
      className="flex h-8 items-center gap-1 rounded-full bg-ink/8 px-3 text-xs"
    >
      {label}
      <X className="size-3.5" aria-hidden="true" />
    </button>
  );
}

// Ҷойҳо аз постҳо меоянд, ё он чи навишта шуд. GPS пурсида намешавад.
function PlaceSheet({
  onChoose,
  onClose,
}: {
  onChoose: (name: string) => void;
  onClose: () => void;
}) {
  const t = useT();
  const [text, setText] = useState("");
  const typed = text.trim().slice(0, 100);
  const q = useDebounced(typed);
  const { data } = useQuery({
    queryKey: ["places", q],
    queryFn: () =>
      api<{ places: { name: string }[] }>(`/places?q=${encodeURIComponent(q)}`),
  });
  const names = (data?.places ?? []).map(({ name }) => name);
  const rows = typed && !names.includes(typed) ? [typed, ...names] : names;
  return (
    <Sheet full title={t.notes.place} onClose={onClose}>
      <SearchField value={text} label={t.notes.search} onChange={setText} />
      <ul className="min-h-0 flex-1 overflow-y-auto px-3.5 pt-3 pb-6">
        {rows.map((name) => (
          <li key={name}>
            <button
              type="button"
              onClick={() => onChoose(name)}
              className="flex min-h-14 w-full items-center gap-3.5 text-left font-semibold"
            >
              <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-ink/8">
                <MapPin className="size-5" aria-hidden="true" />
              </span>
              <span className="min-w-0 truncate">{name}</span>
            </button>
          </li>
        ))}
        {data && !rows.length && (
          <li className="py-8 text-center text-muted">{t.notes.placeHint}</li>
        )}
      </ul>
    </Sheet>
  );
}
