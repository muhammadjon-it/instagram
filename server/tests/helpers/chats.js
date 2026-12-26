import { startStories } from "./stories.js";

// Дунёи Direct: одамон, чатҳо ва паёмҳо тавассути API.
export async function startChats(options) {
  const w = await startStories(options);
  let number = 0;
  return Object.assign(w, {
    open: async (user, accountId) =>
      (await w.ok(user, "POST", "/conversations", { accountId })).id,
    send: (user, conversationId, body, extra = {}) =>
      w.ok(user, "POST", "/messages", {
        conversationId,
        clientMessageId: `m${(number += 1)}`,
        body,
        ...extra,
      }),
    chat: (user, id) => w.ok(user, "GET", `/conversations/${id}`),
    list: (user, folder = "chats") =>
      w.ok(user, "GET", `/conversations?folder=${folder}`),
    ids: async (user, folder) =>
      (await w.list(user, folder)).conversations.map((chat) => chat.id),
    unread: async (user) =>
      (await w.ok(user, "GET", "/auth/me")).unread.messages,
    restrict: (user, id, data) =>
      w.ok(user, "PATCH", `/profiles/${id}/restriction`, data),
    texts: async (user, id) =>
      (await w.chat(user, id)).messages.map((message) => message.body),
  });
}
