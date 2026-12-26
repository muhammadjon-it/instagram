// Пайвасти мустақими ду браузер (WebRTC). Овоз ва тасвир аз сервери мо намегузаранд.
export type Signal = {
  description?: RTCSessionDescriptionInit;
  round?: number; // рақами таклиф: ҷавоби таклифи кӯҳна нодида мемонад
  candidate?: RTCIceCandidateInit;
  restart?: boolean; // тарафи дигар хоҳиш мекунад, ки аз нав пайваст кунем
  camera?: boolean;
};

export type Peer = ReturnType<typeof createPeer>;

// Танҳо зангзананда (offerer) таклиф месозад, пас ду таклиф бо ҳам намебархӯранд.
export function createPeer({
  iceServers,
  stream,
  video,
  offerer,
  send,
  onRemote,
  onState,
  onCamera,
}: {
  iceServers: RTCIceServer[];
  stream: MediaStream;
  video: boolean;
  offerer: boolean;
  send: (signal: Signal) => void;
  onRemote: (stream: MediaStream) => void;
  onState: (state: "connected" | "broken") => void;
  onCamera: (on: boolean) => void;
}) {
  const pc = new RTCPeerConnection({ iceServers });
  const remote = new MediaStream();
  for (const track of stream.getTracks()) pc.addTrack(track, stream);
  // Худам камера надорам, вале тасвири ҳамсуҳбатро мебинам (014-AC16).
  if (offerer && video && !stream.getVideoTracks().length)
    pc.addTransceiver("video", { direction: "recvonly" });

  pc.ontrack = ({ track }) => {
    remote.addTrack(track);
    onRemote(remote);
  };
  pc.onicecandidate = ({ candidate }) =>
    candidate && send({ candidate: candidate.toJSON() });
  pc.onconnectionstatechange = () => {
    if (pc.connectionState === "connected") onState("connected");
    if (["disconnected", "failed"].includes(pc.connectionState))
      onState("broken");
  };

  // Кадамҳо пайи ҳам мераванд, вагарна номзад пеш аз таклиф меояд.
  let line = Promise.resolve();
  const step = (work: () => Promise<void>) => {
    line = line.then(work).catch(() => {});
    return line;
  };
  let early: RTCIceCandidateInit[] = [];
  let current = 0;

  const offer = (iceRestart = false) =>
    step(async () => {
      if (pc.signalingState === "closed") return;
      // Таклифи пешина ҳангоми қатъи шабака гум шудааст.
      if (pc.signalingState === "have-local-offer")
        await pc.setLocalDescription({ type: "rollback" });
      await pc.setLocalDescription(await pc.createOffer({ iceRestart }));
      send({ description: pc.localDescription!.toJSON(), round: ++current });
    });

  return {
    start: () => (offerer ? offer() : undefined),
    restart: () => (offerer ? offer(true) : send({ restart: true })),
    receive({ description, round, candidate, restart, camera }: Signal) {
      if (camera !== undefined) onCamera(camera);
      if (restart && offerer) offer(true);
      if (description)
        step(async () => {
          if (description.type === "answer" && round !== current) return;
          await pc.setRemoteDescription(description);
          if (description.type === "offer") {
            await pc.setLocalDescription(await pc.createAnswer());
            send({ description: pc.localDescription!.toJSON(), round });
          }
          const waiting = early;
          early = [];
          for (const item of waiting)
            await pc.addIceCandidate(item).catch(() => {});
        });
      if (candidate)
        step(async () => {
          if (!pc.remoteDescription) early.push(candidate);
          // Номзади пайвасти пештара баъди restart дигар лозим нест.
          else await pc.addIceCandidate(candidate).catch(() => {});
        });
    },
    close() {
      pc.ontrack = pc.onicecandidate = pc.onconnectionstatechange = null;
      pc.close();
    },
  };
}
