import { create } from "zustand";

export type CameraProblem = "insecure" | "denied" | "missing" | "busy";
type Choice = { camera?: string; microphone?: string };

// Камера аз пешнамоиш то эфир як ҷараён мемонад: ҳангоми «Оғоз» аз нав кушода намешавад.
export const useCamera = create<{
  stream: MediaStream | null;
  problem: CameraProblem | null;
  opening: boolean;
  choice: Choice;
  devices: MediaDeviceInfo[];
}>(() => ({
  stream: null,
  problem: null,
  opening: false,
  choice: {},
  devices: [],
}));
const { getState: get, setState: set } = useCamera;
let turn = 0;

const stop = (stream: MediaStream | null) =>
  stream?.getTracks().forEach((track) => track.stop());

export async function openCamera(
  choice: Choice = get().choice,
): Promise<MediaStream | null> {
  // Камера танҳо дар localhost ё https кор мекунад (015-AC3).
  if (!navigator.mediaDevices?.getUserMedia) {
    set({ problem: "insecure" });
    return null;
  }
  const mine = ++turn;
  stop(get().stream);
  set({ stream: null, problem: null, opening: true, choice });
  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      video: {
        ...(choice.camera
          ? { deviceId: { exact: choice.camera } }
          : { facingMode: "user" }),
        width: { ideal: 1280 },
        height: { ideal: 720 },
        frameRate: { ideal: 30, max: 30 },
      },
      audio: {
        ...(choice.microphone && { deviceId: { exact: choice.microphone } }),
        echoCancellation: true,
        noiseSuppression: true,
      },
    });
    // Саҳифа дар байн баста ё дастгоҳи дигар интихоб шуд.
    if (mine !== turn) {
      stop(stream);
      return null;
    }
    const devices = await navigator.mediaDevices.enumerateDevices();
    set({ stream, opening: false, devices });
    return stream;
  } catch (error) {
    if (mine !== turn) return null;
    const { name } = error as DOMException;
    set({
      opening: false,
      problem:
        name === "NotAllowedError" || name === "SecurityError"
          ? "denied"
          : name === "NotFoundError" || name === "OverconstrainedError"
            ? "missing"
            : "busy",
    });
    return null;
  }
}
export function closeCamera() {
  turn += 1;
  stop(get().stream);
  set({ stream: null, opening: false, problem: null });
}
