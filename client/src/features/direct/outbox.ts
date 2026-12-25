import type { QueryClient } from "@tanstack/react-query";
import { create } from "zustand";
import type { FileInfo } from "@/features/posts/create/files";
import { api, endSession, toError, type ApiError } from "@/shared/api/client";
import { sendFile } from "@/shared/api/upload";
import {
  merge,
  patchChat,
  refreshChats,
  type AnyMessage,
  type Reply,
} from "./api";

export type Voice = { blob: Blob; url: string; durationMs: number };
type Draft = {
  conversationId: string;
  body: string | null;
  replyTo: (Reply & { available: true }) | null;
  file?: FileInfo;
  voice?: Voice;
};
// Паёме, ки ҳанӯз дар сервер нест. Калидаш ҳангоми такрор ҳамон мемонад (009-AC12).
export type Pending = Draft & {
  key: string;
  state: "sending" | "failed";
  progress: number | null; // қисми боршуда, null: файл нест ё пурра рафт
  uploadId?: string;
  uploaded?: boolean;
  error?: ApiError;
};

// Навбат дар хотираи саҳифа аст: гузариш ба чати дигар онро гум намекунад.
export const useOutbox = create<{ items: Pending[] }>(() => ({ items: [] }));
const change = (key: string, data: Partial<Pending>) =>
  useOutbox.setState(({ items }) => ({
    items: items.map((item) =>
      item.key === key ? { ...item, ...data } : item,
    ),
  }));
const find = (key: string) =>
  useOutbox.getState().items.find((item) => item.key === key);

export function dropSent(key: string) {
  const item = find(key);
  if (!item) return;
  useOutbox.setState(({ items }) => ({
    items: items.filter((other) => other !== item),
  }));
  aborts.get(key)?.abort();
  aborts.delete(key);
  const url = item.file?.url ?? item.voice?.url;
  // Акси нав то омадани файли сервер метавонад ҳанӯз дар экран бошад.
  if (url) setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

const aborts = new Map<string, AbortController>();
const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function upload(key: string, signal: AbortSignal) {
  const { file, voice } = find(key)!;
  const body = file?.file ?? voice?.blob;
  if (!body) return undefined;
  const failed = (error: ApiError) => {
    // Файл дар сервер коркард нашуд: такрор онро аз нав мефиристад.
    change(key, { uploadId: undefined, uploaded: false });
    throw error;
  };
  let { uploadId } = find(key)!;
  if (!uploadId) {
    ({ id: uploadId } = await api<{ id: string }>("/uploads/init", {
      method: "POST",
      headers: { "idempotency-key": crypto.randomUUID() },
      body: {
        kind: voice
          ? "message-voice"
          : file!.isVideo
            ? "message-video"
            : "message-image",
        mimeType: voice ? voice.blob.type.split(";")[0] : file!.mimeType,
        byteSize: body.size,
        durationMs: voice?.durationMs ?? file?.durationMs,
      },
    }));
    change(key, { uploadId });
  }
  if (!find(key)?.uploaded) {
    change(key, { progress: 0 });
    await sendFile(
      `/uploads/${uploadId}/content`,
      body,
      (progress) => change(key, { progress }),
      signal,
    ).catch((error: ApiError) => {
      if (error.code !== "UPLOAD_ALREADY_RECEIVED") throw error;
    });
    await api(`/uploads/${uploadId}/complete`, { method: "POST", body: {} });
    change(key, { uploaded: true });
  }
  change(key, { progress: null });
  for (;;) {
    if (signal.aborted) throw toError(0);
    const { state } = await api<{ state: string }>(`/uploads/${uploadId}`);
    if (state === "PUBLISHED") return uploadId;
    if (state === "FAILED")
      return failed(
        toError(500, { messageKey: "errors.mediaProcessingFailed" }),
      );
    await pause(400);
  }
}

// Матнҳои як чат паси ҳам мераванд, то тартиб нигоҳ дошта шавад. Файл онҳоро интизор намекунонад.
const lines = new Map<string, Promise<unknown>>();

async function deliver(client: QueryClient, key: string) {
  const abort = new AbortController();
  aborts.set(key, abort);
  try {
    const mediaId = await upload(key, abort.signal);
    const item = find(key);
    if (!item || abort.signal.aborted) return;
    const message = await api<AnyMessage>("/messages", {
      method: "POST",
      body: {
        conversationId: item.conversationId,
        clientMessageId: key,
        ...(item.body !== null && { body: item.body }),
        ...(mediaId && { mediaId }),
        ...(item.replyTo && { replyToId: item.replyTo.id }),
      },
    });
    patchChat(client, item.conversationId, (data) => ({
      ...data,
      messages: merge(data.messages, [message]),
    }));
    dropSent(key);
    refreshChats(client);
  } catch (failure) {
    const error = failure as ApiError;
    if (error.code === "UNAUTHENTICATED") endSession();
    // Хатои 400-и файл: дафъаи дигар аз аввал.
    change(key, {
      state: "failed",
      progress: null,
      error,
      ...(error.status === 400 && { uploadId: undefined, uploaded: false }),
    });
  }
}
function run(client: QueryClient, item: Pending) {
  if (item.file || item.voice) return void deliver(client, item.key);
  const line = (lines.get(item.conversationId) ?? Promise.resolve()).then(() =>
    deliver(client, item.key),
  );
  lines.set(item.conversationId, line);
}

export function sendMessage(client: QueryClient, draft: Draft) {
  const item: Pending = {
    ...draft,
    key: crypto.randomUUID(),
    state: "sending",
    progress: draft.file || draft.voice ? 0 : null,
  };
  useOutbox.setState(({ items }) => ({ items: [...items, item] }));
  run(client, item);
}
export function retry(client: QueryClient, key: string) {
  const item = find(key);
  if (item?.state !== "failed") return;
  change(key, { state: "sending", error: undefined });
  run(client, item);
}
