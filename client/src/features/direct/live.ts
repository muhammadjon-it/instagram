"use client";

import { useQueryClient, type QueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { io, type Socket } from "socket.io-client";
import { create } from "zustand";
import { SESSION_KEY } from "@/features/auth/session";
import { bindCalls } from "@/features/calls/session";
import { refreshInstants } from "@/features/instants/api";
import { bindLive } from "@/features/live/session";
import {
  chatKey,
  merge,
  patchChat,
  patchList,
  refreshChats,
  SCHEDULED_KEY,
  syncChat,
  type AnyMessage,
  type Chat,
  type Presence,
} from "./api";
import { dropSent } from "./outbox";

const TYPING = 5000; // баъди 5 сонияи хомӯшӣ гирифта мешавад (009-AC29)

// Кӣ ҳоло дар кадом чат менависад: чат → ID-и ҳисоб.
export const useTyping = create<{
  chats: Record<string, string | undefined>;
}>(() => ({
  chats: {},
}));
const timers = new Map<string, ReturnType<typeof setTimeout>>();
function setTyping(id: string, who?: string) {
  clearTimeout(timers.get(id));
  if (who)
    timers.set(
      id,
      setTimeout(() => setTyping(id), TYPING),
    );
  if (useTyping.getState().chats[id] !== who)
    useTyping.setState(({ chats }) => ({ chats: { ...chats, [id]: who } }));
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
  if (conversation.folder !== "CHATS") refreshChats(client);
}

function connect(client: QueryClient) {
  const live = io({ path: "/api/socket", transports: ["websocket"] });
  const setSeen = (
    {
      conversationId,
      accountId,
      seq,
    }: { conversationId: string; accountId: string; seq: number },
    seen: boolean,
  ) =>
    patchChat(client, conversationId, (data) => {
      const { group, otherSeenSeq, otherDeliveredSeq } = data.chat;
      // Гурӯҳ: рақами худи ҳамон иштирокчӣ (014-AC9).
      const change = group
        ? {
            group: {
              ...group,
              members: group.members.map((member) =>
                seen && member.id === accountId
                  ? { ...member, seenSeq: Math.max(member.seenSeq, seq) }
                  : member,
              ),
            },
          }
        : {
            otherDeliveredSeq: Math.max(otherDeliveredSeq ?? 0, seq),
            otherSeenSeq: seen
              ? Math.max(otherSeenSeq ?? 0, seq)
              : otherSeenSeq,
          };
      return { ...data, chat: { ...data.chat, ...change } };
    });
  live.on("connect", () => {
    if (watched) live.emit("watch", { conversationId: watched });
    client.invalidateQueries({ queryKey: SESSION_KEY });
    refreshChats(client);
    client.invalidateQueries({ queryKey: SCHEDULED_KEY });
    refreshInstants(client);
    for (const { queryKey, state } of client
      .getQueryCache()
      .findAll({ queryKey: ["direct-chat"] }))
      if (state.data) syncChat(client, String(queryKey[1])).catch(() => {});
  });
  live.on("message", (payload, received) => {
    received?.(true);
    setTyping(payload.conversation.id);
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
  live.on("typing", (event: { conversationId: string; accountId: string }) =>
    setTyping(event.conversationId, event.accountId),
  );
  live.on("scheduled", ({ conversationId }: { conversationId: string }) =>
    client.invalidateQueries({ queryKey: [...SCHEDULED_KEY, conversationId] }),
  );
  // Instant-и нав, кушодашуда ё эҳтимоли скриншот: огоҳинома низ нав мешавад.
  live.on("instants", () => {
    refreshInstants(client);
    client.invalidateQueries({ queryKey: SESSION_KEY });
  });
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
    const unbindCalls = bindCalls(live);
    const unbindLive = bindLive(live, client);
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
      unbindCalls();
      unbindLive();
      live.disconnect();
      if (socket === live) socket = null;
    };
  }, [client]);
}
