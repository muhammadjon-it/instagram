import type { ApiError } from "@/shared/api/client";

type Switch = {
  send: (on: boolean) => Promise<unknown>;
  // Экранро иваз мекунад: ҳолати нав ва фарқи шумора.
  show: (on: boolean, step: number) => void;
  onError: (error: ApiError) => void;
};
const wanted = new Map<string, boolean>();

// Лайк, захира: экран фавран иваз мешавад, дархостҳо паси ҳам мераванд ва танҳо интихоби охирин мемонад.
// Дар хато ҳолати охирини қабулкардаи сервер бармегардад.
export async function flip(
  key: string,
  current: boolean,
  { send, show, onError }: Switch,
) {
  const next = !(wanted.get(key) ?? current);
  const busy = wanted.has(key);
  wanted.set(key, next);
  show(next, next ? 1 : -1);
  if (busy) return;
  let saved = current;
  try {
    while (wanted.get(key) !== saved) {
      const sent = wanted.get(key)!;
      await send(sent);
      saved = sent;
    }
  } catch (error) {
    if (wanted.get(key) !== saved) show(saved, saved ? 1 : -1);
    onError(error as ApiError);
  } finally {
    wanted.delete(key);
  }
}
