"use client";

import { useQueryClient, type QueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { io, type Socket } from "socket.io-client";
import { create } from "zustand";
import { SESSION_KEY } from "@/features/auth/session";
import {
  chatKey,
  merge,
  patchChat,
  patchList,
  refreshChats,
  syncChat,
  type AnyMessage,
  type Chat,
  type Presence,
} from "./api";
import { dropSent } from "./outbox";

const TYPING = 5000; // баъди 5 сонияи хомӯшӣ гирифта мешавад (009-AC29)

// Чатҳое, ки ҳамсуҳбат ҳоло дар онҳо менависад.
export const useTyping = create<{ chats: Record<string, boolean> }>(() => ({
  chats: {},
}));
const timers = new Map<string, ReturnType<typeof setTimeout>>();
function setTyping(id: string, on: boolean) {
  clearTimeout(timers.get(id));
  if (on)
    timers.set(
      id,
      setTimeout(() => setTyping(id, false), TYPING),
    );
  if (Boolean(useTyping.getState().chats[id]) !== on)
    useTyping.setState(({ chats }) => ({ chats: { ...chats, [id]: on } }));
}

let socket: Socket | null = null;
let watched: string | null = null;
// Чати дар экран буда: сервер ҳолати ҳамсуҳбатро мефиристад ва огоҳинома намесозад.
export function watchChat(id: string | null) {
  watched = id;
  if (socket?.connected) socket.emit("watch", id ? { conversationId: id } : {});
}
let typedAt = 0;
export function sendTyping(id: string) {
  if (Date.now() - typedAt < 2000) return;
  typedAt = Date.now();
  // volatile: бе алоқа ин хабар лозим нест ва дар навбат намемонад.
  socket?.volatile.emit("typing", { conversationId: id });
}
export const stopTyping = () => {
  typedAt = 0;
};

function onMessage(
  client: QueryClient,
  { message, conversation }: { message: AnyMessage; conversation: Chat },
) {
  const key = chatKey(conversation.id);
  if (client.getQueryData(key))
    patchChat(client, conversation.id, (data) => ({
      ...data,
      chat: conversation,
      messages:
        data.nextCursor && message.seq < Number(data.nextCursor)
          ? data.messages
          : merge(data.messages, [message]),
    }));
  // Чат ҳоло кушода мешавад: ҷавоби пештара метавонад бе ин паём бошад.
  else if (client.isFetching({ queryKey: key }))
    client.invalidateQueries({ queryKey: key });
  dropSent(message.clientMessageId);
  patchList(client, conversation);
  if (conversation.folder === "REQUESTS") refreshChats(client);
}

function connect(client: QueryClient) {
  const live = io({ path: "/api/socket", transports: ["websocket"] });
  const setSeen = (
    { conversationId, seq }: { conversationId: string; seq: number },
    seen: boolean,
  ) =>
    patchChat(client, conversationId, (data) => ({
      ...data,
      chat: {
        ...data.chat,
        otherDeliveredSeq: Math.max(data.chat.otherDeliveredSeq, seq),
        otherSeenSeq: seen
          ? Math.max(data.chat.otherSeenSeq, seq)
          : data.chat.otherSeenSeq,
      },
    }));
  live.on("connect", () => {
    if (watched) live.emit("watch", { conversationId: watched });
    client.invalidateQueries({ queryKey: SESSION_KEY });
    refreshChats(client);
    for (const { queryKey, state } of client
      .getQueryCache()
      .findAll({ queryKey: ["direct-chat"] }))
      if (state.data) syncChat(client, String(queryKey[1])).catch(() => {});
  });
  live.on("message", (payload, received) => {
    received?.(true);
    setTyping(payload.conversation.id, false);
    onMessage(client, payload);
    client.invalidateQueries({ queryKey: SESSION_KEY });
  });
  live.on("message:changed", (payload) => {
    onMessage(client, payload);
    client.invalidateQueries({ queryKey: SESSION_KEY });
  });
  live.on("conversation", ({ conversation }: { conversation: Chat }) => {
    patchChat(client, conversation.id, (data) => ({
      ...data,
      chat: conversation,
    }));
    patchList(client, conversation);
    client.invalidateQueries({ queryKey: SESSION_KEY });
  });
  live.on("seen", (event) => setSeen(event, true));
  live.on("delivered", (event) => setSeen(event, false));
  live.on("typing", ({ conversationId }: { conversationId: string }) =>
    setTyping(conversationId, true),
  );
  live.on(
    "presence",
    (event: { conversationId: string; presence: Presence }) => {
      patchChat(client, event.conversationId, (data) => ({
        ...data,
        chat: { ...data.chat, presence: event.presence },
      }));
    },
  );
  return live;
}

// Як пайваст барои тамоми барнома: шумораи меню дар ҳар саҳифа зинда аст (009-AC7).
export function useLive() {
  const client = useQueryClient();
  useEffect(() => {
    const live = connect(client);
    socket = live;
    // Браузер баргашти шабакаро зудтар аз интизории Socket.IO медонад.
    const online = () => {
      if (!live.connected) live.disconnect().connect();
    };
    const offline = () => {
      live.disconnect();
    };
    window.addEventListener("online", online);
    window.addEventListener("offline", offline);
    return () => {
      window.removeEventListener("online", online);
      window.removeEventListener("offline", offline);
      live.disconnect();
      if (socket === live) socket = null;
    };
  }, [client]);
}
