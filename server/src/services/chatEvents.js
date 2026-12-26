import { createConversationService } from "./conversation.js";
import { createMessageService } from "./message.js";

// Хабарҳои зинда. Ҳар иштирокчӣ паёмро бо ҳуқуқи худаш мегирад (009-AC35),
// ва агар канал кор накунад, худи амал аллакай дар база аст.
export function createChatEvents({ db, live, logger }) {
  const online = (id) => live.isOnline(id);
  const chats = createConversationService(db, { online });
  const messages = createMessageService(db);
  const quietly =
    (work) =>
    async (...args) => {
      try {
        await work(...args);
      } catch (error) {
        logger.error("live.event_failed", {
          errorName: error.name,
          errorCode: error.code,
        });
      }
    };
  const tellDelivered = (accountId, changed) => {
    // Дар гурӯҳ «Расид» нест, танҳо «Кӣ дидааст».
    for (const { conversationId, otherId, seq } of changed)
      if (otherId)
        live.emit(otherId, "delivered", { conversationId, accountId, seq });
  };
  // active: бе касоне, ки аз гурӯҳ баромадаанд.
  const members = async (conversationId, active = false) =>
    (
      await db.conversationParticipant.findMany({
        where: { conversationId, ...(active && { leftSeq: null }) },
        select: { accountId: true },
      })
    ).map((row) => row.accountId);

  return {
    // event: message (нав) ё message:changed (таҳрир, emoji, Unsend)
    message: quietly(async (id, event = "message") => {
      const { conversationId, senderId } = await db.message.findUniqueOrThrow({
        where: { id },
        select: { conversationId: true, senderId: true },
      });
      for (const accountId of await members(conversationId)) {
        if (!live.isOnline(accountId)) continue;
        const message = await messages.read(id, accountId);
        if (!message) continue;
        const payload = {
          message,
          conversation: await chats.summary(conversationId, accountId),
        };
        const received = await live.emit(accountId, event, payload, {
          ack: event === "message" && accountId !== senderId,
        });
        if (received)
          tellDelivered(
            accountId,
            await chats.delivered(accountId, conversationId),
          );
      }
    }),
    // Ҳолати чат барои як шахс: қабул, ҳазф, хонда шуд.
    chat: quietly(async (conversationId, accountId) => {
      live.emit(accountId, "conversation", {
        conversation: await chats.summary(conversationId, accountId),
      });
    }),
    // Ҳамаи иштирокчиён: ном, акс, admin ё рӯйхат иваз шуд.
    everyone: quietly(async (conversationId) => {
      for (const accountId of await members(conversationId))
        if (live.isOnline(accountId))
          live.emit(accountId, "conversation", {
            conversation: await chats.summary(conversationId, accountId),
          });
    }),
    // Дар канал аъзоён аз ҳамдигар бехабаранд (R-177).
    seen: quietly(async (conversationId, accountId, seen) => {
      const { seq, otherId, isChannel } = seen;
      if (isChannel) return;
      const people = otherId ? [otherId] : await members(conversationId, true);
      for (const id of people)
        if (id !== accountId)
          live.emit(id, "seen", { conversationId, accountId, seq });
    }),
    connected: quietly(async (accountId) =>
      tellDelivered(accountId, await chats.delivered(accountId)),
    ),
    typing: quietly(async (conversationId, accountId) => {
      const chat = await chats.requireChat(conversationId, accountId);
      // Restrict ва дархости қабулнашуда Typing-ро низ пинҳон мекунанд.
      if (chat.folder !== "CHATS" || chat.blocked || chat.blockedByOther)
        return;
      if (chat.leftSeq !== null) return;
      if (chat.isChannel && chat.adminId !== accountId) return;
      const people = chat.otherId
        ? [chat.otherId]
        : await members(conversationId, true);
      for (const id of people)
        if (id !== accountId)
          live.emit(id, "typing", { conversationId, accountId });
    }),
    presence: quietly(async (conversationId, viewerId, socket) => {
      const { presence, other } = await chats.summary(conversationId, viewerId);
      if (!other) return;
      socket.emit("presence", {
        conversationId,
        accountId: other.id,
        presence,
      });
    }),
  };
}
