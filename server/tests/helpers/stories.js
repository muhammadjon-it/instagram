import assert from "node:assert/strict";
import { makeAccount, startStack } from "./env.js";

export const HOUR = 60 * 60_000;
export const DAY = 24 * HOUR;

// Дунёи хурд барои тестҳои Story: одамон, обуна, Story-и тайёр дар база.
export async function startStories(options) {
  const s = await startStack(options);
  let number = 0;
  const w = {
    s,
    db: s.db,
    async people(...names) {
      number += 1;
      return Promise.all(
        names.map(
          async (name) => (await makeAccount(s.db, `${name}_${number}`)).id,
        ),
      );
    },
    follow: (followerId, followingId, status = "ACCEPTED") =>
      s.db.follow.create({ data: { followerId, followingId, status } }),
    close: (ownerId, friendId) =>
      s.db.closeFriend.create({ data: { ownerId, friendId } }),
    block: (ownerId, targetId, blocked = true) =>
      w.ok(ownerId, "PATCH", `/profiles/${targetId}/restriction`, { blocked }),
    call: (user, method, path, body, headers) =>
      s.call(user, method, `/api${path}`, body, headers),
    async ok(user, method, path, body, headers) {
      const answer = await w.call(user, method, path, body, headers);
      assert.ok(answer.status < 300, `${path} ${JSON.stringify(answer.body)}`);
      return answer.body;
    },
    async status(...args) {
      return (await w.call(...args)).status;
    },
    async code(...args) {
      const { status, body } = await w.call(...args);
      return [status, body.code];
    },
    // Файл дар диск низ ҳаст, то кушодан ва ҳазфи он санҷида шавад.
    async media(ownerId, data = {}) {
      const { objectKey } = await s.storage.put({ bytes: Buffer.from("jpg") });
      return s.db.media.create({
        data: {
          ownerId,
          kind: "story",
          mimeType: "image/jpeg",
          byteSize: 3,
          objectKey,
          state: "PUBLISHED",
          queuedAt: new Date(),
          ...data,
        },
      });
    },
    // age: чанд миллисония пеш нашр шудааст.
    async story(authorId, { age = 0, elements = [], ...data } = {}) {
      const publishedAt = new Date(Date.now() - age);
      const mediaId = data.postId ? undefined : (await w.media(authorId)).id;
      return s.db.story.create({
        data: {
          authorId,
          mediaId,
          state: "PUBLISHED",
          publishedAt,
          createdAt: publishedAt,
          expiresAt: new Date(publishedAt.getTime() + DAY),
          elements: { create: elements.map((e) => ({ x: 0.5, y: 0.5, ...e })) },
          ...data,
        },
        include: { elements: true },
      });
    },
    expire: (id) =>
      s.db.story.update({
        where: { id },
        data: { expiresAt: new Date(Date.now() - 1000) },
      }),
    post: (authorId, data = {}) =>
      s.db.post.create({
        data: {
          authorId,
          state: "PUBLISHED",
          publishedAt: new Date(),
          caption: "матни пост",
          ...data,
        },
      }),
    account: (id, data) => s.db.account.update({ where: { id }, data }),
  };
  return w;
}

export const POLL = {
  kind: "POLL",
  data: { question: null, options: ["Ҳа", "Не"] },
};
export const SLIDER = { kind: "SLIDER", data: { question: null, emoji: "😍" } };
export const QUESTION = { kind: "QUESTION", data: { question: "Чӣ хел?" } };
