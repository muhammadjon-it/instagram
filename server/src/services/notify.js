import { mentionedPeople, mentionsIn } from "./captionLinks.js";

// Навъҳое, ки ҳоло ҳастанд. Навъҳои 009–015 ба ҳамин рӯйхат илова мешаванд.
export const NOTIFICATION_KINDS = [
  "LIKE",
  "COMMENT",
  "REPLY",
  "COMMENT_LIKE",
  "MENTION",
  "REPOST",
  "FOLLOW",
  "FOLLOW_REQUEST",
  "FOLLOW_ACCEPTED",
  "STORY_LIKE",
  "STORY_MENTION",
];

const keyOf = ({ commentId, postId, storyId }) =>
  commentId ?? postId ?? storyId ?? "";

// Дар ҳамон транзаксияи худи амал даъват мешавад. Такрори амал сатри нав намесозад, танҳо пинҳоншударо бармегардонад.
export async function notify(tx, recipients, { kind, actorId, ...target }) {
  const people = await tx.profile.findMany({
    where: {
      accountId: { in: [recipients].flat().filter((id) => id !== actorId) },
      NOT: { mutedNotifications: { has: kind } },
    },
    select: { accountId: true },
  });
  if (!people.length) return;
  const targetKey = keyOf(target);
  const ids = people.map((row) => row.accountId);
  await tx.notification.createMany({
    data: ids.map((recipientId) => ({
      recipientId,
      actorId,
      kind,
      targetKey,
      postId: target.postId ?? null,
      commentId: target.commentId ?? null,
      storyId: target.storyId ?? null,
    })),
    skipDuplicates: true,
  });
  await tx.notification.updateMany({
    where: {
      recipientId: { in: ids },
      actorId,
      kind,
      targetKey,
      active: false,
    },
    data: { active: true },
  });
}

// Амал бекор шуд: огоҳинома аз рӯйхат ва шумора меравад.
export const withdraw = (
  tx,
  { kind, actorId, recipientId, postId, commentId, storyId },
) =>
  tx.notification.updateMany({
    where: {
      kind: { in: [kind].flat() },
      actorId,
      recipientId,
      targetKey: keyOf({ postId, commentId, storyId }),
    },
    data: { active: false },
  });

// Обуна аз байн рафт: огоҳиномаҳои ҳарду тараф дар бораи он низ.
export async function withdrawFollow(tx, followerId, followingId) {
  await withdraw(tx, {
    kind: ["FOLLOW", "FOLLOW_REQUEST"],
    actorId: followerId,
    recipientId: followingId,
  });
  await withdraw(tx, {
    kind: "FOLLOW_ACCEPTED",
    actorId: followingId,
    recipientId: followerId,
  });
}

// Дархост қабул шуд.
export async function notifyAccepted(tx, followerIds, followingId) {
  await tx.notification.updateMany({
    where: {
      kind: "FOLLOW_REQUEST",
      recipientId: followingId,
      actorId: { in: followerIds },
    },
    data: { active: false },
  });
  await notify(tx, followerIds, {
    kind: "FOLLOW_ACCEPTED",
    actorId: followingId,
  });
}

// Як шарҳ ба як кас як огоҳинома: ҷавоб, баъд шарҳ ба пост, баъд қайди ном (007-AC4).
// known: касоне, ки аллакай медонанд.
export async function notifyComment(tx, post, comment, known = []) {
  const { id: commentId, authorId: actorId, parentId } = comment;
  const target = { actorId, postId: post.id, commentId };
  const told = new Set([actorId, ...known]);
  const tell = async (kind, ids) => {
    const fresh = ids.filter((id) => !told.has(id));
    fresh.forEach((id) => told.add(id));
    if (fresh.length) await notify(tx, fresh, { ...target, kind });
  };
  if (parentId) {
    const parent = await tx.comment.findUniqueOrThrow({
      where: { id: parentId },
      select: { authorId: true, state: true },
    });
    await tell("REPLY", [parent.authorId]);
    // Шарҳи асосӣ иҷозатро интизор аст: дигарон ин ҷавобро намебинанд.
    if (parent.state === "PENDING") return;
  }
  await tell("COMMENT", [post.authorId]);
  await tell(
    "MENTION",
    await mentionedPeople(tx, mentionsIn(comment.body), post.authorId, actorId),
  );
}

// Қайди ном дар тавсиф. before: тавсифи пешина, то танҳо номҳои нав хабар гиранд (007-AC5).
export async function notifyCaption(tx, { id, authorId, caption }, before) {
  const [names, old] = [mentionsIn(caption), mentionsIn(before)];
  const gone = old.filter((name) => !names.includes(name));
  if (gone.length)
    await tx.notification.updateMany({
      where: {
        kind: "MENTION",
        actorId: authorId,
        targetKey: id,
        recipient: { username: { in: gone } },
      },
      data: { active: false },
    });
  const people = await mentionedPeople(
    tx,
    names.filter((name) => !old.includes(name)),
    authorId,
    authorId,
  );
  await notify(tx, people, { kind: "MENTION", actorId: authorId, postId: id });
}
