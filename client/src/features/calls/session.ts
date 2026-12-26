import type { Socket } from "socket.io-client";
import { create } from "zustand";
import type { Person } from "@/features/direct/api";
import { createPeer, type Peer, type Signal } from "./peer";

const RECONNECT = 20_000; // 014-AC18
const ANSWER = 10_000;

export type Result =
  | "ended"
  | "declined"
  | "missed"
  | "busy"
  | "lost"
  | "unavailable"
  | "already"
  | "noMic"
  | "denied"
  | "unsupported";
export type Call = {
  callId: string | null;
  conversationId: string;
  person: Person;
  video: boolean;
  outgoing: boolean;
  // incoming: ба ман занг мезананд. over: натиҷа ва «Занги дубора».
  phase:
    "incoming" | "calling" | "connecting" | "active" | "reconnecting" | "over";
  result: Result | null;
  startedAt: number | null;
  muted: boolean;
  camera: boolean; // камераи ман фаъол аст
  hasCamera: boolean;
  theirCamera: boolean;
  local: MediaStream | null;
  remote: MediaStream | null;
};

// Як занг барои тамоми барнома: гузаштан ба саҳифаи дигар онро қатъ намекунад.
export const useCall = create<{ call: Call | null }>(() => ({ call: null }));
const get = () => useCall.getState().call;
const patch = (data: Partial<Call>) =>
  useCall.setState(({ call }) => ({ call: call && { ...call, ...data } }));

let socket: Socket | null = null;
let peer: Peer | null = null;
let key: string | null = null; // исбот, ки баъди қатъи алоқа ҳамон тараф баргашт
let early: Signal[] = [];
let timer: ReturnType<typeof setTimeout> | undefined;
let turn = 0; // занги нав ҷавоби дери занги пештараро нодида мегирад

const fresh = (data: Partial<Call>): Call => ({
  callId: null,
  conversationId: "",
  person: { id: "", deleted: true },
  video: false,
  outgoing: true,
  phase: "calling",
  result: null,
  startedAt: null,
  muted: false,
  camera: false,
  hasCamera: false,
  theirCamera: true,
  local: null,
  remote: null,
  ...data,
});

function release() {
  turn += 1;
  clearTimeout(timer);
  peer?.close();
  peer = null;
  key = null;
  early = [];
  get()
    ?.local?.getTracks()
    .forEach((track) => track.stop());
}
// Занг тамом: равзана ё мепӯшад, ё сабабро нишон медиҳад.
function finish(result: Result | null) {
  if (!get()) return;
  release();
  if (result)
    patch({
      phase: "over",
      result,
      local: null,
      remote: null,
      startedAt: null,
    });
  else useCall.setState({ call: null });
}
export const closeCall = () => finish(null);

type Answer = {
  error?: "BUSY" | "UNAVAILABLE" | "ALREADY_IN_CALL" | "INVALID" | "GONE";
  callId: string;
  key: string;
  iceServers: RTCIceServer[];
  active?: boolean;
};
async function ask(event: string, body: object): Promise<Answer> {
  if (!socket?.connected) return { error: "UNAVAILABLE" } as Answer;
  return socket
    .timeout(ANSWER)
    .emitWithAck(event, body)
    .catch(() => ({ error: "UNAVAILABLE" }) as Answer);
}
const tell = (event: string, body: object) =>
  socket?.connected && socket.emit(event, body);

// Микрофон ҳатмист, камера не: бе он занг бо садо меравад (014-AC16, 014-AC17).
async function openMedia(video: boolean): Promise<MediaStream | Result> {
  if (!navigator.mediaDevices || typeof RTCPeerConnection === "undefined")
    return "unsupported";
  const audio = { echoCancellation: true, noiseSuppression: true };
  if (video)
    try {
      return await navigator.mediaDevices.getUserMedia({
        audio,
        video: { facingMode: "user", width: { ideal: 1280 } },
      });
    } catch {
      // Камера нест ё иҷозат надорад: бо микрофон кӯшиш мекунем.
    }
  try {
    return await navigator.mediaDevices.getUserMedia({ audio });
  } catch (error) {
    const { name } = error as DOMException;
    if (name === "NotAllowedError" || name === "SecurityError") return "denied";
    return name === "NotFoundError" ? "noMic" : "unsupported";
  }
}

function connect(iceServers: RTCIceServer[], stream: MediaStream) {
  const call = get()!;
  peer = createPeer({
    iceServers,
    stream,
    video: call.video,
    offerer: call.outgoing,
    send: (data) => tell("call:signal", { callId: get()?.callId, data }),
    onRemote: (remote) => patch({ remote: new MediaStream(remote) }),
    onCamera: (theirCamera) => patch({ theirCamera }),
    onState(state) {
      if (state === "connected") {
        clearTimeout(timer);
        return patch({
          phase: "active",
          startedAt: get()?.startedAt ?? Date.now(),
        });
      }
      if (get()?.phase === "active") reconnect();
    },
  });
  waitOrLose();
  peer.start();
  for (const signal of early.splice(0)) peer.receive(signal);
  if (call.video && !stream.getVideoTracks().length)
    tell("call:signal", { callId: call.callId, data: { camera: false } });
}
// 20 сония барои пайваст, баъд занг қатъ мешавад.
function waitOrLose() {
  clearTimeout(timer);
  timer = setTimeout(() => {
    tell("call:end", { callId: get()?.callId, lost: true });
    finish("lost");
  }, RECONNECT);
}
function reconnect() {
  patch({ phase: "reconnecting" });
  waitOrLose();
  peer?.restart();
}

export async function startCall(
  conversationId: string,
  person: Person,
  video: boolean,
) {
  const now = get();
  if (now && now.phase !== "over") return;
  useCall.setState({ call: fresh({ conversationId, person, video }) });
  const mine = (turn += 1);
  const media = await openMedia(video);
  if (turn !== mine) {
    if (typeof media !== "string")
      media.getTracks().forEach((track) => track.stop());
    return;
  }
  if (typeof media === "string") return finish(media);
  const hasCamera = media.getVideoTracks().length > 0;
  patch({ local: media, camera: hasCamera, hasCamera });
  const answer = await ask("call:start", { conversationId, video });
  if (turn !== mine) {
    // Дар ин байн занг бекор шуд.
    if (answer.callId) tell("call:end", { callId: answer.callId });
    return;
  }
  if (answer.error)
    return finish(
      answer.error === "BUSY"
        ? "busy"
        : answer.error === "ALREADY_IN_CALL"
          ? "already"
          : "unavailable",
    );
  key = answer.key;
  servers = answer.iceServers;
  patch({ callId: answer.callId });
}
let servers: RTCIceServer[] = [];

export async function acceptCall() {
  const call = get();
  if (call?.phase !== "incoming") return;
  patch({ phase: "connecting" });
  const mine = (turn += 1);
  const media = await openMedia(call.video);
  if (turn !== mine) {
    if (typeof media !== "string")
      media.getTracks().forEach((track) => track.stop());
    return;
  }
  if (typeof media === "string") {
    tell("call:end", { callId: call.callId });
    return finish(media);
  }
  const hasCamera = media.getVideoTracks().length > 0;
  patch({ local: media, camera: hasCamera, hasCamera });
  const answer = await ask("call:accept", { callId: call.callId });
  if (turn !== mine) return;
  if (answer.error) return finish("lost");
  key = answer.key;
  connect(answer.iceServers, media);
}

// Рад, бекор ё анҷом: сервер аз рӯйи ҳолат худаш медонад.
export function endCall() {
  const call = get();
  if (!call) return;
  if (call.callId) tell("call:end", { callId: call.callId });
  finish(null);
}

export function toggleMute() {
  const call = get();
  if (!call?.local) return;
  const muted = !call.muted;
  for (const track of call.local.getAudioTracks()) track.enabled = !muted;
  patch({ muted });
}
export function toggleCamera() {
  const call = get();
  if (!call?.local || !call.hasCamera) return;
  const camera = !call.camera;
  for (const track of call.local.getVideoTracks()) track.enabled = camera;
  patch({ camera });
  tell("call:signal", { callId: call.callId, data: { camera } });
}

type Ringing = {
  callId: string;
  conversationId: string;
  video: boolean;
  from: Person;
};

// Ҳамон пайвасти Direct (features/direct/live.ts).
export function bindCalls(live: Socket) {
  socket = live;
  const isMine = (callId: string) => {
    const call = get();
    return call && call.phase !== "over" && call.callId === callId;
  };
  live.on("connect", async () => {
    const call = get();
    if (!call || call.phase === "over") return;
    // Агар занг ҳанӯз зинда бошад, сервер онро дубора мефиристад.
    if (call.phase === "incoming") return finish(null);
    if (!call.callId || !key) return;
    const answer = await ask("call:resume", { callId: call.callId, key });
    if (!isMine(call.callId)) return;
    if (answer.error === "GONE") return finish("lost");
    if (!peer && answer.active) {
      // Қабул маҳз ҳангоми қатъи алоқа омад.
      const { local } = get()!;
      patch({ phase: "connecting" });
      if (local) connect(servers, local);
    } else if (peer) peer.restart();
  });
  live.on("call:ringing", ({ from, ...data }: Ringing) => {
    const call = get();
    if (call && call.phase !== "over") return;
    release();
    useCall.setState({
      call: fresh({
        ...data,
        person: from,
        outgoing: false,
        phase: "incoming",
      }),
    });
  });
  live.on("call:accepted", ({ callId }: { callId: string }) => {
    const call = get();
    if (!isMine(callId) || peer || !call?.local) return;
    patch({ phase: "connecting" });
    connect(servers, call.local);
  });
  live.on(
    "call:signal",
    ({ callId, data }: { callId: string; data: Signal }) => {
      if (!isMine(callId)) return;
      if (peer) peer.receive(data);
      else early.push(data);
    },
  );
  live.on("call:resumed", ({ callId }: { callId: string }) => {
    if (isMine(callId) && get()?.outgoing) peer?.restart();
  });
  live.on(
    "call:ended",
    ({ callId, reason }: { callId: string; reason: Result | "elsewhere" }) => {
      const call = get();
      if (!call || !isMine(callId)) return;
      // Занги ҷавобнадода ё дар равзанаи дигар қабулшуда: равзана худаш мепӯшад.
      if (reason === "elsewhere" || call.phase === "incoming")
        return finish(null);
      finish(reason);
    },
  );
  // Саҳифа пӯшида мешавад: ҳамсуҳбат набояд 20 сония интизор шавад.
  const leave = () => {
    const call = get();
    if (call?.callId && !["over", "incoming"].includes(call.phase))
      tell("call:end", { callId: call.callId });
  };
  window.addEventListener("pagehide", leave);
  return () => {
    window.removeEventListener("pagehide", leave);
    finish(null);
    if (socket === live) socket = null;
  };
}
