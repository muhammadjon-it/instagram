"use client";

import { cn } from "cn";
import { EllipsisVertical, MicOff, Volume2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useMe } from "@/features/auth/session";
import { useT } from "@/shared/i18n/LocaleProvider";
import { Avatar } from "@/shared/ui/Avatar";
import { Menu, MenuContent, MenuItem, MenuTrigger } from "@/shared/ui/menu";
import { useLiveAction, type Live, type Person } from "./api";
import { useCamera } from "./camera";
import { getRecorder, muteGuest, useLiveRoom } from "./session";

const GRID = ["", "", "grid-rows-2", "grid-cols-2 grid-rows-2"];

// Видеоҳо: як кас тамоми экран, ду кас боло ва поён, 3–4 шабака. Сабт ҳамон тақсимро дорад (recorder.ts).
export function LiveStage({ live, covered }: { live: Live; covered: boolean }) {
  const t = useT();
  const me = useMe();
  const { seats, onAir, muted, cameraOff } = useLiveRoom();
  const camera = useCamera((state) => state.stream);
  const [silent, setSilent] = useState(false); // браузер садоро манъ кард
  const videos = useRef(new Map<string, HTMLVideoElement>());
  const people: Person[] = [
    live.host,
    ...live.guests.filter(({ status }) => status === "JOINED"),
  ];
  const seatOf = (id: string) =>
    id === me.id
      ? camera && (onAir || live.isHost)
        ? { stream: camera, muted, cameraOff }
        : undefined
      : seats[id];

  // Сабт ҳамон видеоҳоеро мегирад, ки пахшкунанда мебинад.
  useEffect(() => {
    const recorder = getRecorder();
    if (!recorder) return;
    recorder.show(people.flatMap(({ id }) => videos.current.get(id) ?? []));
    const tracks = new Map<string, MediaStreamTrack>();
    for (const { id } of people) {
      const track = seatOf(id)?.stream.getAudioTracks()[0];
      if (track) tracks.set(id, track);
    }
    recorder.hear(tracks);
  });

  return (
    <div
      className={cn(
        "relative grid size-full overflow-hidden bg-black",
        GRID[Math.min(people.length, 3)],
      )}
    >
      {people.map((person, index) => (
        <Tile
          key={person.id}
          person={person}
          seat={seatOf(person.id)}
          mine={person.id === me.id}
          silent={silent || covered}
          onBlocked={() => setSilent(true)}
          onVideo={(video) => {
            if (video) videos.current.set(person.id, video);
            else videos.current.delete(person.id);
          }}
          className={
            people.length === 3 && index === 0 ? "col-span-2" : undefined
          }
          live={live}
        />
      ))}
      {silent && !covered && (
        <button
          type="button"
          onClick={() => setSilent(false)}
          className="absolute top-1/2 left-1/2 z-10 flex h-11 -translate-1/2 items-center gap-2 rounded-full bg-black/70 px-5 text-sm font-semibold text-white"
        >
          <Volume2 className="size-5" aria-hidden="true" />
          {t.live.sound}
        </button>
      )}
    </div>
  );
}

function Tile({
  person,
  seat,
  mine,
  silent,
  onBlocked,
  onVideo,
  className,
  live,
}: {
  person: Person;
  seat?: { stream: MediaStream; muted: boolean; cameraOff: boolean };
  mine: boolean;
  silent: boolean;
  onBlocked: () => void;
  onVideo: (video: HTMLVideoElement | null) => void;
  className?: string;
  live: Live;
}) {
  const t = useT();
  const ref = useRef<HTMLVideoElement>(null);
  const isHost = person.id === live.host.id;
  const stream = seat?.stream;
  useEffect(() => {
    const video = ref.current!;
    if (video.srcObject !== (stream ?? null)) video.srcObject = stream ?? null;
    video.muted = mine || silent;
    if (stream)
      video.play().catch((error: DOMException) => {
        if (error.name !== "NotAllowedError") return;
        video.muted = true;
        void video.play().catch(() => {});
        onBlocked();
      });
    // onBlocked ҳар дафъа нав аст, вале маънояш якест.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stream, mine, silent]);
  return (
    <div className={cn("relative min-h-0 min-w-0 bg-[#1a1a1a]", className)}>
      <video
        ref={(video) => {
          ref.current = video;
          onVideo(video);
        }}
        playsInline
        aria-label={t.live.watch(person.username)}
        className={cn(
          "absolute inset-0 size-full object-cover",
          mine && "-scale-x-100",
          (!seat || seat.cameraOff) && "invisible",
        )}
      />
      {(!seat || seat.cameraOff) && (
        <span className="absolute inset-0 flex items-center justify-center">
          <Avatar
            name={person.username}
            mediaId={person.avatarMediaId}
            className="size-24 text-4xl"
          />
        </span>
      )}
      {!isHost && (
        <div className="absolute inset-x-2 bottom-2 flex items-center gap-1.5 text-sm font-semibold text-white">
          <span className="truncate rounded-full bg-black/50 px-2.5 py-1">
            {person.username}
          </span>
          {seat?.muted && (
            <span className="rounded-full bg-black/50 p-1.5">
              <MicOff className="size-4" aria-label={t.live.guestMuted} />
            </span>
          )}
          {live.isHost && <GuestMenu live={live} guest={person} />}
        </div>
      )}
    </div>
  );
}

function GuestMenu({ live, guest }: { live: Live; guest: Person }) {
  const t = useT();
  const action = useLiveAction(live.id);
  return (
    <Menu modal={false}>
      <MenuTrigger
        aria-label={`${t.live.more}: ${guest.username}`}
        className="ml-auto flex size-9 items-center justify-center rounded-full bg-black/50"
      >
        <EllipsisVertical className="size-5" aria-hidden="true" />
      </MenuTrigger>
      <MenuContent align="end">
        <MenuItem onSelect={() => void muteGuest(guest.id)}>
          {t.live.muteGuest}
        </MenuItem>
        <MenuItem
          className="text-danger-ink"
          onSelect={() =>
            action.mutate({
              path: `/guests/${guest.id}`,
              body: { status: "REMOVED" },
            })
          }
        >
          {t.live.removeGuest}
        </MenuItem>
      </MenuContent>
    </Menu>
  );
}
