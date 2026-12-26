import { withTransaction } from "../db/transaction.js";
import { appError, forbidden, invalid } from "../utils/errors.js";
import { viewablePosts } from "./access.js";
import { audioInclude, toAudio, usableAudio } from "./audioAccess.js";
import { readRequired } from "./caption.js";
import { afterCursor, toCursor } from "./cursor.js";
import { withExtras } from "./postExtras.js";
import { postInclude, toPostDto } from "./publication.js";
import { literal } from "./search.js";

const PAGE = 24;
const MAX_TITLE = 100;
const MAX_UPLOADS = 20;
const BROWSE = 50;

export function createAudioService(db) {
  const open = async (id, viewerId) => {
    const row = await db.audio.findFirst({
      where: { AND: [{ id }, usableAudio(viewerId)] },
      include: audioInclude,
    });
    if (!row) throw forbidden();
    return row;
  };
  // Reel-ҳо бо ин садо, ки бинанда мебинад.
  const uses = (id, viewerId) => ({
    AND: [
      { state: "PUBLISHED" },
      { OR: [{ audioId: id }, { ownAudio: { id } }] },
      { hiddenFor: { none: { accountId: viewerId } } },
      viewablePosts(viewerId),
    ],
  });
  return {
    // Барои интихоби мусиқӣ: китобхонаи лоиҳа ва файлҳои худи корбар (017-AC11).
    async list(viewerId, q = "") {
      const text = typeof q === "string" ? q.trim().slice(0, MAX_TITLE) : "";
      const title = text
        ? { title: { contains: literal(text), mode: "insensitive" } }
        : {};
      const find = (where, rest) =>
        db.audio.findMany({
          where: { AND: [where, title] },
          include: audioInclude,
          ...rest,
        });
      const [library, own] = await Promise.all([
        find({ kind: "LIBRARY" }, { orderBy: { title: "asc" } }),
        find(
          {
            AND: [{ kind: "UPLOAD", ownerId: viewerId }, usableAudio(viewerId)],
          },
          { orderBy: { createdAt: "desc" }, take: MAX_UPLOADS },
        ),
      ]);
      return { library: library.map(toAudio), own: own.map(toAudio) };
    },
    // Рӯйхати мусиқии Note. Файли боркардаи корбар нест: онро дӯст намешунавад.
    async browse(viewerId, { q, tab = "foryou" }) {
      const tabs = {
        foryou: { kind: "LIBRARY" },
        trending: {},
        saved: { savedBy: { some: { accountId: viewerId } } },
        original: { kind: "ORIGINAL" },
      };
      if (!Object.hasOwn(tabs, tab)) throw invalid("tab");
      const text = typeof q === "string" ? q.trim().slice(0, MAX_TITLE) : "";
      const has = { contains: literal(text), mode: "insensitive" };
      const rows = await db.audio.findMany({
        where: {
          AND: [
            tabs[tab],
            usableAudio(viewerId),
            {
              OR: [
                { kind: "LIBRARY" },
                { kind: "ORIGINAL", mediaId: { not: null } },
              ],
            },
            text ? { OR: [{ title: has }, { owner: { username: has } }] } : {},
          ],
        },
        include: {
          ...audioInclude,
          savedBy: { where: { accountId: viewerId } },
        },
        orderBy:
          tab === "trending"
            ? [{ posts: { _count: "desc" } }, { id: "asc" }]
            : [{ createdAt: "desc" }, { id: "asc" }],
        take: BROWSE,
      });
      return {
        items: rows.map((row) => ({
          ...toAudio(row),
          saved: row.savedBy.length > 0,
        })),
      };
    },
    async get(id, viewerId) {
      const row = await open(id, viewerId);
      const [reelCount, saved] = await Promise.all([
        db.post.count({ where: uses(id, viewerId) }),
        db.savedAudio.count({ where: { accountId: viewerId, audioId: id } }),
      ]);
      return { ...toAudio(row), reelCount, saved: saved > 0 };
    },
    async reels(id, viewerId, cursor) {
      await open(id, viewerId);
      const rows = await db.post.findMany({
        where: {
          AND: [uses(id, viewerId), afterCursor(cursor, "id", "publishedAt")],
        },
        orderBy: [{ publishedAt: "desc" }, { id: "desc" }],
        take: PAGE + 1,
        include: postInclude,
      });
      const page = rows.slice(0, PAGE);
      return {
        reels: await withExtras(db, viewerId, page.map(toPostDto)),
        nextCursor:
          rows.length > PAGE
            ? toCursor(page.at(-1), page.at(-1).id, "publishedAt")
            : null,
      };
    },
    // Файли худи корбар. Он дарҳол дар Saved аст, то дар Create ёфта шавад.
    async upload(accountId, { mediaId, title }) {
      const name = readRequired(title, "title", MAX_TITLE);
      if (typeof mediaId !== "string" || !mediaId) throw invalid("mediaId");
      return withTransaction(db, async (tx) => {
        await tx.$queryRaw`SELECT "id" FROM "Media" WHERE "id" = ${mediaId} FOR UPDATE`;
        const media = await tx.media.findUnique({
          where: { id: mediaId },
          include: { audio: { select: { id: true } } },
        });
        if (media?.ownerId !== accountId) throw forbidden();
        if (media.kind !== "audio") throw invalid("mediaId", "WRONG_KIND");
        if (media.audio) throw appError(409, "MEDIA_ALREADY_USED");
        if (!media.objectKey) throw appError(409, "UPLOAD_INCOMPLETE");
        const row = await tx.audio.create({
          data: {
            kind: "UPLOAD",
            title: name,
            ownerId: accountId,
            mediaId,
            savedBy: { create: { accountId } },
          },
          include: audioInclude,
        });
        await tx.media.update({
          where: { id: mediaId },
          data: { queuedAt: media.queuedAt ?? new Date() },
        });
        return { ...toAudio(row), saved: true };
      });
    },
    async save(id, accountId) {
      await open(id, accountId);
      await db.savedAudio.createMany({
        data: [{ accountId, audioId: id }],
        skipDuplicates: true,
      });
      return { id, saved: true };
    },
    async unsave(id, accountId) {
      await db.savedAudio.deleteMany({ where: { accountId, audioId: id } });
      return { id, saved: false };
    },
    // Дастнорас: танҳо ID, то корбар онро аз рӯйхат хориҷ карда тавонад.
    async saved(accountId, cursor) {
      const rows = await db.savedAudio.findMany({
        where: { accountId, ...afterCursor(cursor, "audioId") },
        orderBy: [{ createdAt: "desc" }, { audioId: "desc" }],
        take: PAGE + 1,
      });
      const page = rows.slice(0, PAGE);
      const found = await db.audio.findMany({
        where: {
          AND: [
            { id: { in: page.map((row) => row.audioId) } },
            usableAudio(accountId),
          ],
        },
        include: audioInclude,
      });
      return {
        items: page.map(({ audioId }) => {
          const row = found.find(({ id }) => id === audioId);
          return { id: audioId, audio: row ? toAudio(row) : null };
        }),
        nextCursor:
          rows.length > PAGE
            ? toCursor(page.at(-1), page.at(-1).audioId)
            : null,
      };
    },
  };
}
