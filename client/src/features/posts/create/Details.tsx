"use client";

import { useQuery } from "@tanstack/react-query";
import { MapPin, UserRound, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useDebounced } from "@/features/interactions/AccountPicker";
import { CoverPicker } from "@/features/reels/create/CoverPicker";
import { useFrames } from "@/features/reels/create/useFrames";
import { api } from "@/shared/api/client";
import { useT } from "@/shared/i18n/LocaleProvider";
import { Avatar } from "@/shared/ui/Avatar";
import { Button } from "@/shared/ui/button";
import { Dialog, DialogContent } from "@/shared/ui/dialog";
import { Input } from "@/shared/ui/input";
import { changeItem, useCreate, type Item } from "./createStore";
import { AltField, OptionFields } from "../options/OptionFields";
import { MusicRow } from "./MusicPicker";

export function Details() {
  const t = useT();
  const { items, selected, music, options } = useCreate();
  const item = items[selected];
  return (
    <div className="flex flex-col gap-1 border-t border-line px-4 py-3">
      <PlaceField />
      <TagRow />
      <MusicRow
        music={music}
        onChange={(music) => useCreate.setState({ music })}
      />
      {item?.isVideo && <VideoCover key={item.key} item={item} />}
      {item && !item.isVideo && (
        <AltField
          label={t.options.altOf(selected + 1)}
          src={item.url}
          value={item.alt ?? ""}
          onChange={(alt) => changeItem(item.key, { alt })}
        />
      )}
      <OptionFields
        value={options}
        onChange={(change) =>
          useCreate.setState({ options: { ...options, ...change } })
        }
      />
    </div>
  );
}

function PlaceField() {
  const t = useT();
  const words = t.extras;
  const place = useCreate((state) => state.place);
  const q = useDebounced(place.trim());
  const { data } = useQuery({
    queryKey: ["places", q],
    queryFn: () =>
      api<{ places: { name: string }[] }>(`/places?q=${encodeURIComponent(q)}`),
    enabled: q.length > 0,
  });
  return (
    <div className="flex items-center gap-2">
      <MapPin className="size-4 shrink-0 text-muted" aria-hidden="true" />
      <Input
        value={place}
        maxLength={100}
        list="place-options"
        aria-label={words.place}
        placeholder={words.placeHint}
        onChange={(event) => useCreate.setState({ place: event.target.value })}
      />
      <datalist id="place-options">
        {data?.places.map(({ name }) => (
          <option key={name} value={name} />
        ))}
      </datalist>
    </div>
  );
}

type Found = { id: string; username: string; avatarMediaId: string | null };

function TagRow() {
  const t = useT();
  const words = t.extras;
  const people = useCreate((state) => state.people);
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button
        variant="ghost"
        size="default"
        className="self-start"
        onClick={() => setOpen(true)}
      >
        <UserRound className="size-4" aria-hidden="true" />
        {words.tag}
        {people.length > 0 && ` (${people.length})`}
      </Button>
      {open && <TagDialog onClose={() => setOpen(false)} />}
    </>
  );
}

function TagDialog({ onClose }: { onClose: () => void }) {
  const t = useT();
  const words = t.extras;
  const { items, selected, people } = useCreate();
  const item = items[selected];
  const photo = item && !item.isVideo;
  const [point, setPoint] = useState<{ x: number; y: number } | null>(null);
  const [text, setText] = useState("");
  const q = useDebounced(text.trim());
  const { data } = useQuery({
    queryKey: ["tag-search", q],
    queryFn: () =>
      api<{ accounts: Found[] }>(
        `/search?type=accounts&q=${encodeURIComponent(q)}`,
      ),
    enabled: q.length > 0,
  });
  const add = ({ id, username }: Found) => {
    const rest = people.filter((one) => one.accountId !== id);
    if (rest.length >= 20) return;
    useCreate.setState({
      people: [
        ...rest,
        {
          accountId: id,
          username,
          ...(photo && { itemKey: item.key, ...(point ?? { x: 0.5, y: 0.5 }) }),
        },
      ],
    });
    setText("");
    setPoint(null);
  };
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent title={words.tag} className="md:w-[420px]">
        <div className="flex max-h-[70dvh] flex-col gap-3 overflow-y-auto p-4">
          {photo && (
            <>
              <p className="text-sm text-muted">{words.tagPhoto}</p>
              <button
                type="button"
                aria-label={words.tagPoint}
                className="relative mx-auto max-w-full"
                onClick={(event) => {
                  const box = event.currentTarget.getBoundingClientRect();
                  // Аз клавиатура: марказ.
                  if (!event.detail) return setPoint({ x: 0.5, y: 0.5 });
                  setPoint({
                    x: (event.clientX - box.left) / box.width,
                    y: (event.clientY - box.top) / box.height,
                  });
                }}
              >
                <img
                  src={item.url}
                  alt={item.file.name}
                  className="max-h-64 max-w-full"
                />
                {[
                  ...people.filter((one) => one.itemKey === item.key),
                  ...(point
                    ? [{ accountId: "new", username: "•", ...point }]
                    : []),
                ].map((one) => (
                  <span
                    key={one.accountId}
                    className="absolute -translate-x-1/2 -translate-y-1/2 rounded-md bg-black/80 px-2 py-1 text-xs text-white"
                    style={{
                      left: `${(one.x ?? 0.5) * 100}%`,
                      top: `${(one.y ?? 0.5) * 100}%`,
                    }}
                  >
                    {one.username}
                  </span>
                ))}
              </button>
            </>
          )}
          <Input
            type="search"
            value={text}
            aria-label={words.tagSearch}
            placeholder={words.tagSearch}
            onChange={(event) => setText(event.target.value)}
          />
          {q && data && (
            <ul>
              {data.accounts.map((account) => (
                <li key={account.id}>
                  <button
                    type="button"
                    className="flex min-h-12 w-full items-center gap-3 text-sm font-semibold"
                    onClick={() => add(account)}
                  >
                    <Avatar
                      name={account.username}
                      mediaId={account.avatarMediaId}
                      className="size-8 text-xs"
                    />
                    {account.username}
                  </button>
                </li>
              ))}
              {!data.accounts.length && (
                <li className="py-2 text-sm text-muted">{words.nothing}</li>
              )}
            </ul>
          )}
          {people.length > 0 && (
            <ul aria-label={words.tagged}>
              {people.map((one) => (
                <li
                  key={one.accountId}
                  className="flex min-h-11 items-center justify-between text-sm"
                >
                  {one.username}
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={words.tagRemove(one.username)}
                    onClick={() =>
                      useCreate.setState({
                        people: people.filter((p) => p !== one),
                      })
                    }
                  >
                    <X className="size-4" aria-hidden="true" />
                  </Button>
                </li>
              ))}
            </ul>
          )}
          <Button size="profile" onClick={onClose}>
            {words.done}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function VideoCover({ item }: { item: Item }) {
  const t = useT();
  const length = item.durationMs ?? 0;
  const frames = useFrames(item.url, length);
  const cover = item.cover;
  const file = cover && "file" in cover ? cover.file : null;
  const [preview, setPreview] = useState<string | null>(null);
  const video = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const url = file ? URL.createObjectURL(file) : null;
    setPreview(url);
    return () => void (url && URL.revokeObjectURL(url));
  }, [file]);
  const atMs = cover && "atMs" in cover ? cover.atMs : 0;
  return (
    <section aria-label={t.extras.cover} className="flex flex-col gap-2 pt-2">
      <h3 className="text-sm font-semibold">{t.extras.cover}</h3>
      <div className="mx-auto h-40 overflow-hidden rounded-lg bg-black">
        {preview ? (
          <img src={preview} alt={t.extras.cover} className="h-full" />
        ) : (
          <video
            ref={video}
            src={item.url}
            muted
            playsInline
            preload="auto"
            aria-label={t.extras.cover}
            className="h-full"
          />
        )}
      </div>
      <CoverPicker
        frames={frames}
        length={length}
        atMs={atMs}
        hasFile={Boolean(file)}
        onAt={(value) => {
          changeItem(item.key, { cover: { atMs: Math.round(value) } });
          if (video.current) video.current.currentTime = value / 1000;
        }}
        onFile={(chosen) =>
          chosen && changeItem(item.key, { cover: { file: chosen } })
        }
      />
    </section>
  );
}
