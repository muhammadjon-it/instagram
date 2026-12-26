import { audioInclude, toAudio } from "./audioAccess.js";
import { readMusic } from "./postDetails.js";
import { withTransaction } from "../db/transaction.js";
import { appError, forbidden, invalid } from "../utils/errors.js";
import { viewablePosts } from "./access.js";
import { afterCursor, toCursor } from "./cursor.js";
import { countCloseFriends } from "./closeFriends.js";
import { notify, withdraw } from "./notify.js";
import { listPeople } from "./people.js";
import { requireList } from "./peopleLists.js";
import {
  DAY_MS,
  notifyStory,
  postInclude,
  readPublication,
  toMedia,
  toPostDto,
} from "./publication.js";
import { notBlocked } from "./relations.js";
import {
  activeStories,
  isActive,
  requireActive,
  requireOwnStory,
  requireStory,
} from "./storyAccess.js";
import {
  elementDtos,
  elementInclude,
  readAnswer,
  readElements,
} from "./storyElements.js";
import { markShare } from "./shareMark.js";

export const EDIT_MS = 15 * 60_000;
const canEdit = (story) =>
  story.state === "PUBLISHED" &&
  isActive(story) &&
  Date.now() - story.publishedAt < EDIT_MS;
// Таҳрири Poll ва Quiz баъди ҷавоби аввал манъ аст (R-162).
const LOCKED = ["POLL", "QUIZ"];
const same = (a, b) =>
  a.x === b.x &&
  a.y === b.y &&
  Object.keys({ ...a.data, ...b.data }).every(
    (key) => JSON.stringify(a.data[key]) === JSON.stringify(b.data[key]),
  );

const ARCHIVE_PAGE = 24;
const ANSWER_PAGE = 30;
const AUDIENCES = ["ALL", "CLOSE_FRIENDS", "LIST"];

const author = postInclude.author;
export const toPerson = (row) => ({
  id: row.id,
  username: row.username,
  displayName: row.profile?.displayName ?? null,
  avatarMediaId: row.profile?.avatarMediaId ?? null,
});
export const storyInclude = {
  media: true,
  author,
  elements: elementInclude,
  audio: { include: audioInclude },
};
const oldestFirst = [{ publishedAt: "asc" }, { id: "asc" }];

// Stories барои як бинанда. Дастрасӣ пеш аз ин санҷида шудааст.
// post null дар Story-и kind POST: пост ҳазф, бойгонӣ ё барои бинанда баста аст (008-AC10).
export async function toStories(db, viewerId, rows) {
  if (!rows.length) return [];
  const storyId = { in: rows.map((row) => row.id) };
  const own = rows.filter((row) => row.authorId === viewerId);
  const [elements, posts, views, counts] = await Promise.all([
    elementDtos(db, viewerId, rows),
    db.post.findMany({
      where: {
        AND: [
          { id: { in: rows.map((row) => row.postId).filter(Boolean) } },
          { state: "PUBLISHED" },
          viewablePosts(viewerId),
        ],
      },
      include: postInclude,
    }),
    db.storyView.findMany({ where: { storyId, accountId: viewerId } }),
    own.length
      ? db.storyView.groupBy({
          by: ["storyId"],
          where: {
            storyId: { in: own.map((row) => row.id) },
            account: notBlocked(viewerId),
          },
          _count: { _all: true },
        })
      : [],
  ]);
  return rows.map((row) => {
    const isOwn = row.authorId === viewerId;
    const view = views.find((item) => item.storyId === row.id);
    const post = posts.find((item) => item.id === row.postId);
    return {
      id: row.id,
      author: toPerson(row.author),
      kind: row.mediaId ? "MEDIA" : "POST",
      // Номи рӯйхати худӣ ва мавҷудияти он ба дигарон гуфта намешавад (R-179).
      audience: row.audience === "LIST" && !isOwn ? "ALL" : row.audience,
      aiLabel: row.aiLabel,
      state: row.state,
      createdAt: row.publishedAt ?? row.createdAt,
      expiresAt: row.expiresAt,
      active: row.state === "PUBLISHED" && isActive(row),
      media: row.media && toMedia(row.media),
      post: post
        ? (({ id, author: by, caption, aspect, media }) => ({
            id,
            author: by,
            caption,
            aspect,
            media: media[0] ?? null,
          }))(toPostDto(post))
        : null,
      elements: elements.get(row.id),
      audio: row.audio
        ? { ...toAudio(row.audio), startMs: row.audioStartMs }
        : null,
      viewer: { seen: Boolean(view), liked: Boolean(view?.likedAt) },
      ...(isOwn && {
        viewerCount:
          counts.find((item) => item.storyId === row.id)?._count._all ?? 0,
        editableUntil: canEdit(row)
          ? new Date(row.publishedAt.getTime() + EDIT_MS)
          : null,
      }),
    };
  });
}

async function readSource(tx, authorId, { mediaId, postId }) {
  if (typeof postId === "string" && postId && mediaId === undefined) {
    const post = await readPublication(tx, postId, authorId);
    if (post.state !== "PUBLISHED") throw forbidden();
    return { postId, state: "PUBLISHED" };
  }
  if (typeof mediaId !== "string" || !mediaId || postId !== undefined)
    throw invalid("mediaId");
  // Қулф намегузорад, ки коркарди файл дар байни санҷиш ва сохтани Story тамом шавад.
  await tx.$queryRaw`SELECT "id" FROM "Media" WHERE "id" = ${mediaId} FOR UPDATE`;
  const media = await tx.media.findUnique({
    where: { id: mediaId },
    include: { stories: { select: { id: true }, take: 1 } },
  });
  if (media?.ownerId !== authorId) throw forbidden();
  if (media.kind !== "story") throw invalid("mediaId", "WRONG_KIND");
  if (!media.queuedAt) throw appError(409, "UPLOAD_INCOMPLETE");
  if (media.state === "FAILED") throw appError(409, "MEDIA_PROCESSING_FAILED");
  // Як файл як Story: вагарна ҳазфи яке файли дигареро мебардорад.
  if (media.stories.length) throw appError(409, "CONFLICT");
  return { mediaId, state: media.state };
}

// Элементи мавҷуд бо id-и худ мемонад, пас ҷавобҳо гум намешаванд.
async function saveElements(tx, story, input) {
  const storyId = story.id;
  await tx.$queryRaw`SELECT "id" FROM "StoryElement" WHERE "storyId" = ${storyId} ORDER BY "id" FOR UPDATE`;
  const old = await tx.storyElement.findMany({
    where: { storyId },
    include: { _count: { select: { answers: true } } },
  });
  const next = await readElements(tx, story.authorId, input, old);
  const kept = new Map(next.filter((e) => e.id).map((e) => [e.id, e]));
  for (const element of old) {
    const now = kept.get(element.id);
    if (
      LOCKED.includes(element.kind) &&
      element._count.answers &&
      !(now && same(now, element))
    )
      throw appError(409, "ELEMENT_ANSWERED");
  }
  const gone = old.filter((element) => !kept.has(element.id));
  await tx.storyElement.deleteMany({
    where: { id: { in: gone.map((element) => element.id) } },
  });
  for (const { id, x, y, data, accountId } of kept.values()) {
    await tx.storyElement.update({
      where: { id },
      data: { x, y, data, accountId },
    });
    if (data.endsAt)
      await tx.storyReminder.updateMany({
        where: { elementId: id },
        data: { at: new Date(data.endsAt) },
      });
  }
  await tx.storyElement.createMany({
    data: next.filter((e) => !e.id).map((e) => ({ ...e, storyId })),
  });
  // Номи хориҷшуда огоҳиномаи худро гум мекунад, номи нав мегирад.
  const people = next.map((e) => e.accountId).filter(Boolean);
  await tx.notification.updateMany({
    where: {
      kind: "STORY_MENTION",
      targetKey: storyId,
      recipientId: { notIn: people },
    },
    data: { active: false },
  });
  await notifyStory(tx, story);
}

export function createStoryService(db) {
  const one = async (client, viewerId, id) =>
    (
      await toStories(client, viewerId, [
        await requireStory(client, id, viewerId, storyInclude),
      ])
    )[0];
  const list = async (viewerId, where, orderBy = oldestFirst) =>
    toStories(
      db,
      viewerId,
      await db.story.findMany({ where, orderBy, include: storyInclude }),
    );

  return {
    // Нишонаи ИИ баъди нашр ҳам иваз мешавад (018-AC11).
    async label(id, authorId, aiLabel) {
      if (typeof aiLabel !== "boolean") throw invalid("aiLabel");
      const { count } = await db.story.updateMany({
        where: { id, authorId },
        data: { aiLabel },
      });
      if (!count) throw forbidden();
      return one(db, authorId, id);
    },
    async create(
      authorId,
      {
        audience = "ALL",
        listId = null,
        elements,
        audio,
        aiLabel = false,
        ...source
      },
    ) {
      if (!AUDIENCES.includes(audience)) throw invalid("audience");
      if (typeof aiLabel !== "boolean") throw invalid("aiLabel");
      return withTransaction(db, async (tx) => {
        const data = await readElements(tx, authorId, elements);
        if (
          audience === "CLOSE_FRIENDS" &&
          !(await countCloseFriends(tx, authorId))
        )
          throw appError(409, "CLOSE_FRIENDS_EMPTY");
        const list =
          audience === "LIST" ? await requireList(tx, authorId, listId) : null;
        const from = await readSource(tx, authorId, source);
        const music = await readMusic(tx, authorId, audio);
        const now = new Date();
        const story = await tx.story.create({
          data: {
            ...from,
            ...music,
            authorId,
            audience,
            listId: list,
            aiLabel,
            // Барои файли дар коркард 24 соат баъди нашр аз нав ҳисоб мешавад (publication.js).
            expiresAt: new Date(now.getTime() + DAY_MS),
            publishedAt: from.state === "PUBLISHED" ? now : null,
            elements: { create: data },
          },
        });
        if (story.state === "PUBLISHED") await notifyStory(tx, story);
        // Илова ба Story як мубодила аст (R-043).
        if (from.postId) await markShare(tx, authorId, from.postId);
        return one(tx, authorId, story.id);
      });
    },
    // 15 дақиқаи аввал: матн, стикер ва мусиқӣ. Тамошо, лайк, ҷавоб ва муҳлат мемонанд (R-162).
    async edit(authorId, id, { elements, audio }) {
      return withTransaction(db, async (tx) => {
        await tx.$queryRaw`SELECT "id" FROM "Story" WHERE "id" = ${id} FOR UPDATE`;
        const story = await requireOwnStory(tx, id, authorId);
        if (!canEdit(story)) throw appError(409, "EDIT_TIME_OVER");
        if (audio !== undefined)
          await tx.story.update({
            where: { id },
            data: audio
              ? await readMusic(tx, authorId, audio)
              : { audioId: null, audioStartMs: 0 },
          });
        if (elements !== undefined) await saveElements(tx, story, elements);
        return one(tx, authorId, id);
      });
    },
    // Қайди худро аз Story-и дигарон гирифтан (R-156).
    async untag(accountId, id) {
      const { authorId } = await requireStory(db, id, accountId);
      await withTransaction(db, async (tx) => {
        await tx.storyElement.deleteMany({
          where: { storyId: id, kind: "MENTION", accountId },
        });
        await withdraw(tx, {
          kind: "STORY_MENTION",
          actorId: authorId,
          recipientId: accountId,
          storyId: id,
        });
      });
      return one(db, accountId, id);
    },
    // Ҳиссаи дидашуда, танҳо барои муаллиф (R-164).
    async watch(viewerId, id, percent) {
      if (!Number.isInteger(percent) || percent < 0 || percent > 100)
        throw invalid("percent");
      await db.storyView.updateMany({
        where: { storyId: id, accountId: viewerId, watched: { lt: percent } },
        data: { watched: percent },
      });
      return { id };
    },
    get: (viewerId, id) => one(db, viewerId, id),
    async ofAccount(viewerId, accountId) {
      const stories = await list(viewerId, {
        AND: [
          { authorId: accountId },
          viewerId === accountId
            ? { state: "PUBLISHED", expiresAt: { gt: new Date() } }
            : activeStories(viewerId),
        ],
      });
      if (!stories.length) throw forbidden();
      return { stories };
    },
    async archive(accountId, cursor) {
      const rows = await db.story.findMany({
        where: {
          authorId: accountId,
          state: "PUBLISHED",
          expiresAt: { lte: new Date() },
          ...afterCursor(cursor, "id", "expiresAt"),
        },
        orderBy: [{ expiresAt: "desc" }, { id: "desc" }],
        take: ARCHIVE_PAGE + 1,
        include: storyInclude,
      });
      const page = rows.slice(0, ARCHIVE_PAGE);
      return {
        stories: await toStories(db, accountId, page),
        nextCursor:
          rows.length > ARCHIVE_PAGE
            ? toCursor(page.at(-1), page.at(-1).id, "expiresAt")
            : null,
      };
    },
    // Stories-и нотайёр ва ноком, танҳо барои муаллиф (008-AC4, 008-AC5).
    pending: async (accountId) => ({
      stories: await list(
        accountId,
        { authorId: accountId, state: { in: ["PROCESSING", "FAILED"] } },
        [{ createdAt: "desc" }, { id: "desc" }],
      ),
    }),
    // Калидҳои файлро медиҳад: он танҳо баъди commit нест мешавад.
    async remove(accountId, id) {
      return withTransaction(db, async (tx) => {
        await tx.$queryRaw`SELECT "id" FROM "Story" WHERE "id" = ${id} FOR UPDATE`;
        const { mediaId } = await requireOwnStory(tx, id, accountId);
        await tx.story.delete({ where: { id } });
        await dropEmptyHighlights(tx, accountId);
        if (!mediaId) return [];
        const media = await tx.media.delete({ where: { id: mediaId } });
        return [media.objectKey, media.displayKey].filter(Boolean);
      });
    },

    async see(viewerId, id) {
      const story = await requireStory(db, id, viewerId);
      if (story.authorId === viewerId) return { id, seen: false };
      // Рӯйхати тамошобинон ҳар касро як бор дорад, омор ҳар кушоданро (R-023).
      await db.storyOpen.create({ data: { storyId: id, accountId: viewerId } });
      await db.storyView.createMany({
        data: [{ storyId: id, accountId: viewerId }],
        skipDuplicates: true,
      });
      return { id, seen: true };
    },
    async like(viewerId, id) {
      const story = await requireActive(db, id, viewerId);
      await withTransaction(db, async (tx) => {
        await tx.storyView.createMany({
          data: [{ storyId: id, accountId: viewerId }],
          skipDuplicates: true,
        });
        const { count } = await tx.storyView.updateMany({
          where: { storyId: id, accountId: viewerId, likedAt: null },
          data: { likedAt: new Date() },
        });
        if (count)
          await notify(tx, story.authorId, {
            kind: "STORY_LIKE",
            actorId: viewerId,
            storyId: id,
          });
      });
      return { id, liked: true };
    },
    // Лайки худро ҳамеша гирифтан мумкин аст, ҷавоб чизеро ошкор намекунад.
    async unlike(viewerId, id) {
      await withTransaction(db, async (tx) => {
        await tx.storyView.updateMany({
          where: { storyId: id, accountId: viewerId },
          data: { likedAt: null },
        });
        await withdraw(tx, {
          kind: "STORY_LIKE",
          actorId: viewerId,
          storyId: id,
        });
      });
      return { id, liked: false };
    },
    async viewers(accountId, id, cursor) {
      await requireOwnStory(db, id, accountId);
      const { items, nextCursor } = await listPeople(db, {
        model: "storyView",
        person: "account",
        where: { storyId: id },
        viewerId: accountId,
        query: { cursor },
      });
      const views = await db.storyView.findMany({
        where: {
          storyId: id,
          accountId: { in: items.map((item) => item.id) },
        },
        select: { accountId: true, likedAt: true, watched: true },
      });
      const viewOf = new Map(views.map((row) => [row.accountId, row]));
      return {
        viewers: items.map((item) => ({
          ...item,
          liked: Boolean(viewOf.get(item.id)?.likedAt),
          watched: viewOf.get(item.id)?.watched ?? 0,
        })),
        nextCursor,
      };
    },

    async answer(viewerId, id, elementId, input, key) {
      await requireActive(db, id, viewerId);
      const element = await db.storyElement.findFirst({
        where: { id: elementId, storyId: id },
      });
      if (!element) throw forbidden();
      const data = readAnswer(element, input);
      // Калиди ягонаи база ҷавоби якумро нигоҳ медорад (008-AC15, 008-AC16).
      await db.storyAnswer.createMany({
        data: [
          {
            elementId,
            accountId: viewerId,
            slot: element.kind === "QUESTION" ? key : "",
            ...data,
          },
        ],
        skipDuplicates: true,
      });
      const { elements } = await one(db, viewerId, id);
      return elements.find((item) => item.id === elementId);
    },
    async answers(accountId, id, elementId, cursor) {
      await requireOwnStory(db, id, accountId);
      const element = await db.storyElement.findFirst({
        where: { id: elementId, storyId: id },
      });
      if (!element) throw forbidden();
      const rows = await db.storyAnswer.findMany({
        where: {
          elementId,
          account: notBlocked(accountId),
          ...afterCursor(cursor),
        },
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        take: ANSWER_PAGE + 1,
        include: { account: author },
      });
      const page = rows.slice(0, ANSWER_PAGE);
      return {
        answers: page.map((row) => ({
          id: row.id,
          account: toPerson(row.account),
          choice: row.choice,
          value: row.value,
          text: row.text,
          createdAt: row.createdAt,
        })),
        nextCursor:
          rows.length > ANSWER_PAGE
            ? toCursor(page.at(-1), page.at(-1).id)
            : null,
      };
    },
  };
}

// Highlight-и бе Story вуҷуд надорад (008-AC44).
export const dropEmptyHighlights = (tx, accountId) =>
  tx.highlight.deleteMany({ where: { accountId, items: { none: {} } } });
