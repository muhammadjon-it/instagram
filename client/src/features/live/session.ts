import type { QueryClient } from "@tanstack/react-query";
import type { types } from "mediasoup-client";
import type { Socket } from "socket.io-client";
import { create } from "zustand";
import { api } from "@/shared/api/client";
import { questionsKey, type Live, type LiveComment } from "./api";
import { closeCamera, openCamera, useCamera } from "./camera";
import { createRecorder, type Recorder } from "./recorder";

type Transport = types.Transport;
type Producer = types.Producer;

const ANSWER = 10_000;
const RETRIES = 5;
const MAX_COMMENTS = 200;
const HOST_BITRATE = 1_500_000;
const GUEST_BITRATE = 600_000;

export type Seat = {
  stream: MediaStream; // овоз ва тасвири як кас
  muted: boolean;
  cameraOff: boolean;
};
// joining ва live: эфир. reconnecting: худкор аз нав пайваст мешавад. failed: тугмаи Retry.
export type Phase =
  | "joining"
  | "live"
  | "reconnecting"
  | "failed"
  | "full"
  | "ended"
  | "removed"
  | "elsewhere"
  | "unavailable";
const empty = () => ({
  id: null as string | null,
  phase: "joining" as Phase,
  live: null as Live | null,
  comments: [] as LiveComment[],
  count: 0,
  seats: {} as Record<string, Seat>, // ID-и ҳисоб → видеои ӯ
  onAir: false, // камераи ман ҳоло ба эфир меравад
  muted: false,
  cameraOff: false,
  mutedByHost: 0,
});
export const useLiveRoom = create(empty);
const { getState: get, setState: set } = useLiveRoom;

type RemoteProducer = {
  id: string;
  accountId: string;
  source: "audio" | "video";
  paused: boolean;
};
let socket: Socket | null = null;
let me: string | null = null; // ID-и ҳисоби ман
let turn = 0; // ҳар ворид шудан рақами нав дорад: ҷавоби дери пешина нодида мемонад
let attempts = 0;
let retry: ReturnType<typeof setTimeout> | undefined;
let device: types.Device | null = null;
let sending: Transport | null = null;
let receiving: Transport | null = null;
let mine: { audio?: Producer; video?: Producer } = {};
let recorder: Recorder | null = null;
const known = new Map<string, RemoteProducer>();
const consumers = new Map<string, types.Consumer>(); // producerId → consumer
const hearts = new Set<(count: number) => void>();

export const getRecorder = () => recorder;
export function onHearts(listener: (count: number) => void) {
  hearts.add(listener);
  return () => void hearts.delete(listener);
}

type Answer = { error?: string } & Record<string, never>;
async function ask<T>(
  event: string,
  body: object = {},
): Promise<T & { error?: string }> {
  if (!socket?.connected) return { error: "OFFLINE" } as Answer as never;
  return socket
    .timeout(ANSWER)
    .emitWithAck(event, body)
    .catch(() => ({ error: "OFFLINE" }));
}

function release() {
  clearTimeout(retry);
  turn += 1;
  sending?.close();
  receiving?.close();
  sending = receiving = device = null;
  mine = {};
  known.clear();
  consumers.clear();
  set({ seats: {}, onAir: false });
}

// Ба эфир даромадан ё баъди қатъи алоқа баргаштан.
async function join() {
  const { id } = get();
  if (!id || !socket?.connected) return;
  release();
  const now = turn;
  const stale = () => now !== turn;
  const answer = await ask<{
    state: Live;
    comments: LiveComment[];
    count: number;
    rtpCapabilities: types.RtpCapabilities;
    producers: RemoteProducer[];
  }>("live:join", { liveId: id });
  if (stale()) return;
  if (answer.error) {
    const phase = (
      {
        LIVE_ENDED: "ended",
        LIVE_FULL: "full",
        FORBIDDEN: "unavailable",
      } as Record<string, Phase>
    )[answer.error];
    return phase ? over(phase) : again();
  }
  set({ live: answer.state, comments: answer.comments, count: answer.count });
  try {
    const { Device } = await import("mediasoup-client");
    const made = await Device.factory();
    await made.load({ routerRtpCapabilities: answer.rtpCapabilities });
    if (stale()) return;
    device = made;
    receiving = await transport("receive");
    if (stale()) return;
    attempts = 0;
    set({ phase: "live" });
    for (const producer of answer.producers) known.set(producer.id, producer);
    await Promise.all([...known.values()].map(consume));
    await syncStage();
  } catch {
    if (!stale()) again();
  }
}
// Кӯшишҳои худкор, баъд тугмаи Retry (015-AC29).
function again() {
  attempts += 1;
  if (attempts > RETRIES) return set({ phase: "failed" });
  set({ phase: "reconnecting" });
  clearTimeout(retry);
  retry = setTimeout(join, attempts * 1000);
}

async function transport(side: "send" | "receive"): Promise<Transport> {
  const options = await ask<types.TransportOptions>("live:transport", { side });
  if (options.error || !device) throw new Error(options.error);
  const now = turn;
  const made =
    side === "send"
      ? device.createSendTransport(options)
      : device.createRecvTransport(options);
  made.on("connect", ({ dtlsParameters }, done, fail) => {
    void ask("live:connect", { side, dtlsParameters }).then(({ error }) =>
      error ? fail(new Error(error)) : done(),
    );
  });
  if (side === "send")
    made.on("produce", ({ kind, rtpParameters }, done, fail) => {
      void ask<{ id: string }>("live:produce", { kind, rtpParameters }).then(
        ({ error, id }) => (error ? fail(new Error(error)) : done({ id })),
      );
    });
  made.on("connectionstatechange", (state) => {
    if (state === "failed" && now === turn) again();
  });
  return made;
}

function patchSeat(accountId: string, change: (seat: Seat) => Partial<Seat>) {
  set(({ seats }) => {
    const seat = seats[accountId] ?? {
      stream: new MediaStream(),
      muted: false,
      cameraOff: false,
    };
    return { seats: { ...seats, [accountId]: { ...seat, ...change(seat) } } };
  });
}
// MediaStream-и нав: элементи video танҳо ҳамин тавр тағйирро мебинад.
const withTracks = (accountId: string) => {
  const tracks = [...consumers.entries()]
    .filter(([id]) => known.get(id)?.accountId === accountId)
    .map(([, consumer]) => consumer.track);
  return new MediaStream(tracks);
};
const pausedState = ({ source, paused }: RemoteProducer) =>
  source === "audio" ? { muted: paused } : { cameraOff: paused };

async function consume(producer: RemoteProducer) {
  if (!receiving || !device || consumers.has(producer.id)) return;
  const now = turn;
  const options = await ask<types.ConsumerOptions>("live:consume", {
    producerId: producer.id,
    rtpCapabilities: device.recvRtpCapabilities,
  });
  if (options.error || now !== turn || !receiving) return;
  const consumer = await receiving.consume(options);
  if (now !== turn || !known.has(producer.id)) return consumer.close();
  consumers.set(producer.id, consumer);
  const { accountId } = producer;
  patchSeat(accountId, () => ({
    stream: withTracks(accountId),
    ...pausedState(known.get(producer.id)!),
  }));
  await ask("live:resume", { consumerId: consumer.id });
}
function forget(producerId: string) {
  const producer = known.get(producerId);
  consumers.get(producerId)?.close();
  consumers.delete(producerId);
  known.delete(producerId);
  if (!producer) return;
  const { accountId } = producer;
  if ([...known.values()].some((row) => row.accountId === accountId))
    return patchSeat(accountId, () => ({ stream: withTracks(accountId) }));
  set(({ seats }) => {
    const { [accountId]: gone, ...rest } = seats;
    return gone ? { seats: rest } : {};
  });
}

// Камераи ман танҳо вақте кор мекунад, ки ман пахшкунанда ё меҳмони қабулшудаам.
let staging = Promise.resolve();
function syncStage() {
  staging = staging.then(stage).catch(() => {
    if (get().phase === "live") again();
  });
  return staging;
}
async function stage() {
  const { live, phase, id } = get();
  if (!live || phase !== "live") return;
  const wanted = live.isHost || live.myGuest === "JOINED";
  if (!wanted) {
    if (!sending) return;
    sending.close();
    sending = null;
    mine = {};
    closeCamera();
    set({ onAir: false, muted: false, cameraOff: false });
    return;
  }
  if (sending) return;
  const now = turn;
  const camera = useCamera.getState();
  const stream = camera.stream ?? (await openCamera());
  if (now !== turn) return;
  // Меҳмон бе камера: ҷояшро холӣ мекунад. Пахшкунанда сабабро дар экран мебинад.
  if (!stream) {
    if (!live.isHost && me) void leaveStage(live, me);
    return;
  }
  const made = await transport("send");
  if (now !== turn) return made.close();
  sending = made;
  const { muted, cameraOff } = get();
  const [video] = stream.getVideoTracks();
  const [audio] = stream.getAudioTracks();
  // Track-ҳо дар дасти useCamera мемонанд: баъди қатъи алоқа ҳамонҳо аз нав фиристода мешаванд.
  if (audio) {
    audio.enabled = !muted;
    mine.audio = await made.produce({ track: audio, stopTracks: false });
  }
  if (video) {
    video.enabled = !cameraOff;
    mine.video = await made.produce({
      track: video,
      stopTracks: false,
      encodings: [{ maxBitrate: live.isHost ? HOST_BITRATE : GUEST_BITRATE }],
      codecOptions: { videoGoogleStartBitrate: 800 },
    });
  }
  if (now !== turn) return;
  if (muted) void ask("live:pause", { source: "audio", paused: true });
  if (cameraOff) void ask("live:pause", { source: "video", paused: true });
  if (live.isHost && !recorder && typeof live.recordedParts === "number" && id)
    recorder = createRecorder(id, live.recordedParts);
  set({ onAir: true });
}

const leaveStage = (live: Live, accountId: string) =>
  api(`/live/${live.id}/guests/${accountId}`, {
    method: "PATCH",
    body: { status: "LEFT" },
  }).catch(() => {});

// Эфир барои ман тамом: камера хомӯш, сабт ба охир мерасад.
function over(phase: Phase) {
  release();
  closeCamera();
  void recorder?.stop();
  recorder = null;
  set({ phase });
}

export function enterLive(id: string, accountId: string) {
  attempts = 0;
  me = accountId;
  if (get().id !== id) set({ ...empty(), id });
  else set({ phase: "joining" });
  void join();
}
export function leaveLive() {
  if (!get().id) return;
  socket?.emit("live:leave", {});
  release();
  closeCamera();
  void recorder?.stop();
  recorder = null;
  set(empty());
}
// Пахшкунанда эфирро тамом мекунад: end — дархости HTTP.
export async function endLive(end: () => Promise<Live>) {
  const request = end();
  const current = recorder;
  recorder = null;
  void current?.stop(request);
  const live = await request;
  over("ended");
  set({ live });
}

export function toggleMine(source: "audio" | "video") {
  const field = source === "audio" ? "muted" : "cameraOff";
  const paused = !get()[field];
  const track = mine[source]?.track;
  if (track) track.enabled = !paused;
  set({ [field]: paused });
  void ask("live:pause", { source, paused });
}
export const muteGuest = (accountId: string) =>
  ask("live:pause", { source: "audio", paused: true, accountId });
export const sendHeart = () =>
  socket?.volatile.emit("live:heart", { count: 1 });

export function addComment(comment: LiveComment) {
  if (comment.kind !== "COMMENT") return;
  set(({ comments }) =>
    comments.some((row) => row.id === comment.id)
      ? {}
      : { comments: [...comments, comment].slice(-MAX_COMMENTS) },
  );
}
export const dropComment = (id: string) =>
  set(({ comments }) => ({ comments: comments.filter((r) => r.id !== id) }));

// Ҳамон пайвасти умумии барнома (features/direct/live.ts).
export function bindLive(next: Socket, queries: QueryClient) {
  socket = next;
  // Ҳодисаи эфири дигар ё пешина ба экран намерасад.
  const on = <T extends object>(
    event: string,
    work: (payload: T & { liveId: string }) => void,
  ) =>
    next.on(event, (payload: T & { liveId: string }) => {
      if (payload?.liveId === get().id) work(payload);
    });
  next.on("connect", () => {
    if (["joining", "live", "reconnecting"].includes(get().phase)) void join();
  });
  next.on("disconnect", () => {
    if (get().id && ["joining", "live"].includes(get().phase)) {
      release();
      set({ phase: "reconnecting" });
    }
  });
  next.on("live:changed", () => {
    void queries.invalidateQueries({ queryKey: ["stories", "bar"] });
    void queries.invalidateQueries({ queryKey: ["profile"] });
  });
  on("live:restart", () => {
    release();
    again();
  });
  on<{ state: Live }>("live:state", ({ state }) => {
    set({ live: state });
    void syncStage();
  });
  on<{ comment: LiveComment }>("live:comment", ({ comment }) =>
    addComment(comment),
  );
  on<{ commentId: string }>("live:comment-removed", ({ commentId }) => {
    dropComment(commentId);
    const { id } = get();
    if (id) void queries.invalidateQueries({ queryKey: questionsKey(id) });
  });
  on("live:question", ({ liveId }) => {
    void queries.invalidateQueries({ queryKey: questionsKey(liveId) });
  });
  on<{ count: number }>("live:count", ({ count }) => set({ count }));
  on<{ count: number }>("live:hearts", ({ count }) =>
    hearts.forEach((listener) => listener(count)),
  );
  on<{ producer: RemoteProducer }>("live:producer", ({ producer }) => {
    known.set(producer.id, producer);
    void consume(producer).catch(() => {});
  });
  on<{ producerId: string }>("live:producer-closed", ({ producerId }) =>
    forget(producerId),
  );
  on<{ producerId: string; paused: boolean }>(
    "live:paused",
    ({ producerId, paused }) => {
      const producer = known.get(producerId);
      if (!producer) return;
      const next = { ...producer, paused };
      known.set(producerId, next);
      if (consumers.has(producerId))
        patchSeat(producer.accountId, () => pausedState(next));
    },
  );
  on("live:muted", () => {
    const track = mine.audio?.track;
    if (track) track.enabled = false;
    set(({ mutedByHost }) => ({ muted: true, mutedByHost: mutedByHost + 1 }));
  });
  on<{ reason: string }>("live:removed", ({ reason }) =>
    over(
      reason === "REMOVED"
        ? "removed"
        : reason === "ELSEWHERE"
          ? "elsewhere"
          : "unavailable",
    ),
  );
  on("live:ended", () => over("ended"));
  if (next.connected) void join();
  return () => {
    if (socket === next) socket = null;
  };
}
