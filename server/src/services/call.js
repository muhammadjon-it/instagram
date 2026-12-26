import { randomUUID } from "node:crypto";
import { withTransaction } from "../db/transaction.js";
import { AppError } from "../utils/errors.js";
import { lockChat, readChat } from "./chatRows.js";
import { createConversationService } from "./conversation.js";
import { addEvent, canVoice, openChat, tellOthers } from "./message.js";

const RING_MS = 60_000;
const GRACE_MS = 20_000;
const MAX_SIGNAL = 100_000;

// Занги дунафара (R-112, R-113, R-132). Сервер танҳо сигнал мерасонад: овоз ва тасвир байни ду браузер меравад.
// Ҳолати занг дар хотираи сервер аст. Анҷоми он ҳамчун сатри хурд дар чат мемонад (014-AC14).
export function createCalls({
  db,
  live,
  chatEvents,
  now = () => new Date(),
  logger,
  iceServers = [],
  ringMs = RING_MS,
  graceMs = GRACE_MS,
}) {
  const chats = createConversationService(db);
  const calls = new Map();
  const busy = new Map(); // accountId → callId

  const fail = (error) =>
    logger.error("call.failed", {
      errorName: error.name,
      errorCode: error.code,
    });
  const later = (work, ms) => {
    const timer = setTimeout(() => work().catch(fail), ms);
    timer.unref();
    return timer;
  };
  const sideOf = (call, accountId) =>
    call.caller.id === accountId
      ? call.caller
      : call.callee.id === accountId
        ? call.callee
        : null;
  const other = (call, side) =>
    side === call.caller ? call.callee : call.caller;
  const send = (side, event, payload) =>
    side.socketId && live.io.to(side.socketId).emit(event, payload);

  // Сатри чат ва огоҳинома. quiet: шахсе, ки зангзанандаро Restrict кардааст, чизе намебинад.
  async function record(call, event, quiet) {
    const { conversationId } = call;
    const senderId = call.caller.id;
    const id = await withTransaction(db, async (tx) => {
      await lockChat(tx, conversationId);
      const chat = await readChat(tx, senderId, conversationId);
      if (!chat) return null;
      const row = await addEvent(tx, {
        conversationId,
        senderId,
        event: { kind: "call", video: call.video, ...event },
        at: now(),
      });
      if (event.status === "MISSED" && !quiet)
        await tellOthers(tx, chat, {
          senderId,
          at: now(),
          watching: (accountId, chatId) => live.isWatching(accountId, chatId),
        });
      return row.id;
    });
    if (id) await chatEvents.message(id);
  }

  // status: ENDED, DECLINED ё MISSED. reason ба экран меравад: ended, declined, missed, lost.
  async function finish(call, status, reason) {
    if (!calls.delete(call.id)) return;
    clearTimeout(call.timer);
    for (const side of [call.caller, call.callee]) {
      clearTimeout(side.timer);
      if (busy.get(side.id) === call.id) busy.delete(side.id);
      if (side === call.callee && call.quiet) continue;
      live.emit(side.id, "call:ended", { callId: call.id, reason });
    }
    await record(
      call,
      {
        status,
        ...(status === "ENDED" && {
          durationMs: Math.max(0, now() - call.acceptedAt),
        }),
      },
      call.quiet,
    );
  }

  async function ringing(call) {
    const { other: from } = await chats.summary(
      call.conversationId,
      call.callee.id,
    );
    return {
      callId: call.id,
      conversationId: call.conversationId,
      video: call.video,
      from,
    };
  }

  async function start(socket, { conversationId, video }) {
    const { accountId } = socket.data;
    if (typeof conversationId !== "string" || typeof video !== "boolean")
      return { error: "INVALID" };
    const chat = await openChat(db, conversationId, accountId);
    // Танҳо чати дунафара, ки ҳарду тараф қабул кардаанд (014-AC12).
    if (chat.isGroup || chat.folder !== "CHATS" || !canVoice(chat))
      return { error: "UNAVAILABLE" };
    const calleeId = chat.otherId;
    const theirs = await readChat(db, calleeId, conversationId);
    if (busy.has(accountId)) return { error: "ALREADY_IN_CALL" };
    const call = {
      id: randomUUID(),
      conversationId,
      video,
      quiet: theirs.folder !== "CHATS",
      acceptedAt: null,
      caller: { id: accountId, socketId: socket.id, key: randomUUID() },
      callee: { id: calleeId, socketId: null, key: randomUUID() },
    };
    if (busy.has(calleeId) && !call.quiet) {
      await record(call, { status: "MISSED" }, false);
      return { error: "BUSY" };
    }
    calls.set(call.id, call);
    busy.set(accountId, call.id);
    if (!call.quiet) busy.set(calleeId, call.id);
    call.timer = later(() => finish(call, "MISSED", "missed"), ringMs);
    if (!call.quiet)
      ringing(call)
        .then(
          (payload) =>
            calls.has(call.id) && live.emit(calleeId, "call:ringing", payload),
        )
        .catch(fail);
    return { callId: call.id, key: call.caller.key, iceServers };
  }

  async function accept(socket, { callId }) {
    const call = calls.get(callId);
    const { accountId } = socket.data;
    if (!call || call.callee.id !== accountId || call.acceptedAt || call.quiet)
      return { error: "GONE" };
    call.acceptedAt = now();
    call.callee.socketId = socket.id;
    clearTimeout(call.timer);
    // Равзанаҳои дигари ҳамин ҳисоб занги худро мепӯшанд (014-AC19).
    socket.to(`account:${accountId}`).emit("call:ended", {
      callId,
      reason: "elsewhere",
    });
    send(call.caller, "call:accepted", { callId });
    return { callId, key: call.callee.key, iceServers };
  }

  // Баъди қатъи шабака: ҳамон тараф бо калиди худаш ва сокети нав (014-AC18).
  async function resume(socket, { callId, key }) {
    const call = calls.get(callId);
    const side = call && sideOf(call, socket.data.accountId);
    if (!side || side.key !== key) return { error: "GONE" };
    clearTimeout(side.timer);
    side.socketId = socket.id;
    send(other(call, side), "call:resumed", { callId });
    return { callId, active: Boolean(call.acceptedAt) };
  }

  // Танҳо равзанае, ки худаш дар занг аст, сигнал мефиристад ва мегирад.
  function signal(socket, { callId, data }) {
    const call = calls.get(callId);
    const side = call && sideOf(call, socket.data.accountId);
    if (!side || !call.acceptedAt || side.socketId !== socket.id) return;
    if (!data || typeof data !== "object") return;
    if (JSON.stringify(data).length > MAX_SIGNAL) return;
    send(other(call, side), "call:signal", { callId, data });
  }

  async function end(socket, { callId, lost }) {
    const call = calls.get(callId);
    const side = call && sideOf(call, socket.data.accountId);
    if (!side) return;
    if (call.acceptedAt) {
      if (side.socketId !== socket.id) return;
      return finish(call, "ENDED", lost === true ? "lost" : "ended");
    }
    return side === call.callee
      ? finish(call, "DECLINED", "declined")
      : finish(call, "MISSED", "ended");
  }

  const answer = (work) => async (input, ack) => {
    let result;
    try {
      result = await work(input ?? {});
    } catch (error) {
      if (!(error instanceof AppError)) fail(error);
      result = { error: "UNAVAILABLE" };
    }
    if (typeof ack === "function") ack(result ?? { ok: true });
  };

  return {
    attach(socket) {
      socket.on(
        "call:start",
        answer((input) => start(socket, input)),
      );
      socket.on(
        "call:accept",
        answer((input) => accept(socket, input)),
      );
      socket.on(
        "call:resume",
        answer((input) => resume(socket, input)),
      );
      socket.on(
        "call:end",
        answer((input) => end(socket, input)),
      );
      socket.on("call:signal", (input) => signal(socket, input ?? {}));
    },
    // Саҳифа ҳангоми занг кушода ё аз нав бор шуд: занг ҳанӯз интизор аст.
    connected(socket) {
      const call = calls.get(busy.get(socket.data.accountId));
      if (!call || call.acceptedAt || call.quiet) return;
      if (call.callee.id !== socket.data.accountId) return;
      ringing(call)
        .then(
          (payload) =>
            calls.has(call.id) &&
            !call.acceptedAt &&
            socket.emit("call:ringing", payload),
        )
        .catch(fail);
    },
    dropped(socket) {
      for (const call of calls.values()) {
        const side = [call.caller, call.callee].find(
          ({ socketId }) => socketId === socket.id,
        );
        if (!side) continue;
        side.socketId = null;
        clearTimeout(side.timer);
        side.timer = later(
          () =>
            call.acceptedAt
              ? finish(call, "ENDED", "lost")
              : finish(call, "MISSED", "lost"),
          graceMs,
        );
      }
    },
    close() {
      for (const call of calls.values()) {
        clearTimeout(call.timer);
        clearTimeout(call.caller.timer);
        clearTimeout(call.callee.timer);
      }
      calls.clear();
      busy.clear();
    },
  };
}
