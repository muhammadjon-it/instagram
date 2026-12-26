import { viewablePosts } from "./access.js";
import { requireCollection } from "./collection.js";
import { afterCursor, toCursor } from "./cursor.js";
import { withExtras } from "./postExtras.js";
import { withTransaction } from "../db/transaction.js";
import { forbidden, invalid } from "../utils/errors.js";
import { readText } from "./caption.js";
import { notify } from "./notify.js";
import { postInclude, readPublication, toPostDto } from "./publication.js";

const PAGE = 24;
const MAX_NOTE = 200;
const MAX_QUERY = 100;
const MINUTE = 60_000;
const YEAR = 366 * 24 * 60 * MINUTE;
const BATCH = 100;

// Ҷустуҷӯ дар захираҳои худ (R-149): тавсиф, муаллиф, ҳештег ва ёддошти худ (R-190).
function matching(accountId, value) {
  if (typeof value !== "string" || value.length > MAX_QUERY) throw invalid("q");
  const text = value.trim();
  if (!text) return {};
  const contains = { contains: text, mode: "insensitive" };
  const name = { contains: text.replace(/^@/, ""), mode: "insensitive" };
  const post = {
    AND: [
      viewablePosts(accountId),
      {
        OR: [
          { caption: contains },
          { author: { username: name } },
          { author: { profile: { displayName: name } } },
          {
            tags: {
              some: { tag: { contains: text.replace(/^#/, "").toLowerCase() } },
            },
          },
          { saves: { some: { accountId, note: contains } } },
        ],
      },
    ],
  };
  return { post };
}

function readTime(value) {
  if (value === null) return null;
  const time = typeof value === "string" ? new Date(value) : null;
  if (!time || Number.isNaN(time.getTime()) || !value.endsWith("Z"))
    throw invalid("remindAt");
  const delay = time - Date.now();
  if (delay < 0) throw invalid("remindAt", "TOO_SOON");
  if (delay > YEAR) throw invalid("remindAt", "TOO_LATE");
  return time;
}

// Захираҳо танҳо барои худи корбар (R-045). collectionId набошад, All Posts.
export function createSaveService(db) {
  return {
    async list(accountId, { collectionId, cursor, q = "" }) {
      const { post } = matching(accountId, q);
      const collection =
        collectionId && (await requireCollection(db, collectionId, accountId));
      const list = {
        orderBy: [{ createdAt: "desc" }, { postId: "desc" }],
        take: PAGE + 1,
      };
      // Дар маҷмуа захираҳои ҳамаи узвҳо меоянд, дастрасӣ ба ҳар пост поён санҷида мешавад (018-AC19).
      const rows = collection
        ? await db.collectionItem.findMany({
            where: {
              collectionId,
              ...(post && { save: { post } }),
              ...afterCursor(cursor, "postId"),
            },
            ...list,
          })
        : await db.save.findMany({
            where: {
              accountId,
              ...(post && { post }),
              ...afterCursor(cursor, "postId"),
            },
            ...list,
          });
      const page = rows.slice(0, PAGE);
      // Посте, ки ҳуқуқи диданаш гум шуд: сатр мемонад, вале танҳо бо null.
      const open = await db.post.findMany({
        where: {
          AND: [
            { id: { in: page.map((row) => row.postId) } },
            viewablePosts(accountId),
          ],
        },
        include: postInclude,
      });
      // Ёддошт ва ёдраскунӣ ҳамеша аз захираи худи корбар, дар маҷмуаи муштарак низ.
      const own = await db.save.findMany({
        where: { accountId, postId: { in: page.map((row) => row.postId) } },
        select: { postId: true, note: true, remindAt: true },
      });
      const posts = await withExtras(db, accountId, open.map(toPostDto));
      return {
        items: page.map(({ postId, createdAt, accountId: by }) => ({
          postId,
          savedAt: createdAt,
          canRemove: by === accountId || collection?.accountId === accountId,
          post: posts.find((post) => post.id === postId) ?? null,
          ...((row) => ({
            saved: Boolean(row),
            note: row?.note ?? null,
            remindAt: row?.remindAt ?? null,
          }))(own.find((row) => row.postId === postId)),
        })),
        nextCursor:
          rows.length > PAGE ? toCursor(page.at(-1), page.at(-1).postId) : null,
      };
    },
    async add(postId, accountId) {
      await readPublication(db, postId, accountId);
      await db.save.createMany({
        data: [{ postId, accountId }],
        skipDuplicates: true,
      });
      return { postId, saved: true };
    },
    // Қайди шахсӣ ва ёдраскунӣ (R-190).
    async update(postId, accountId, input) {
      const data = {};
      if (input.note !== undefined)
        data.note = input.note
          ? (readText(input.note, "note", MAX_NOTE)?.trim() ?? null)
          : null;
      if (input.remindAt !== undefined)
        data.remindAt = readTime(input.remindAt);
      if (!Object.keys(data).length) throw invalid("note");
      const { count } = await db.save.updateMany({
        where: { postId, accountId },
        data,
      });
      if (!count) throw forbidden();
      const { note, remindAt } = await db.save.findUniqueOrThrow({
        where: { accountId_postId: { accountId, postId } },
      });
      return { postId, note, remindAt };
    },
    // База онро аз ҳамаи маҷмуаҳо низ мегирад.
    async remove(postId, accountId) {
      await db.save.deleteMany({ where: { postId, accountId } });
      return { postId, saved: false };
    },
  };
}

// Ёдраскунии вақташ расида: сатр ва огоҳинома дар як транзаксия, пас танҳо як бор (R-190).
export async function sendSaveReminders(db, now = new Date()) {
  const due = await db.save.findMany({
    where: { remindAt: { lte: now } },
    orderBy: { remindAt: "asc" },
    take: BATCH,
    include: { post: { select: { authorId: true } } },
  });
  for (const { accountId, postId, remindAt, post } of due)
    await withTransaction(db, async (tx) => {
      const { count } = await tx.save.updateMany({
        where: { accountId, postId, remindAt },
        data: { remindAt: null },
      });
      if (!count) return;
      const open = await tx.post.count({
        where: { AND: [{ id: postId }, viewablePosts(accountId)] },
      });
      if (open)
        await notify(tx, accountId, {
          kind: "SAVE_REMINDER",
          actorId: post.authorId,
          postId,
          // Ёдраскунии дуюми ҳамон пост огоҳиномаи нав месозад.
          targetKey: `${postId}:${remindAt.getTime()}`,
          toSelf: true,
        });
    });
}
