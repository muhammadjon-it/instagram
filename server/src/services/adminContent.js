import { invalid, notFound } from "../utils/errors.js";

export const REPORT_KINDS = ["POST", "COMMENT", "MESSAGE"];

export function readTarget({ kind, targetId }) {
  if (!REPORT_KINDS.includes(kind)) throw invalid("kind");
  if (typeof targetId !== "string") throw invalid("targetId");
  return { kind, targetId };
}

const person = {
  select: {
    id: true,
    username: true,
    state: true,
    role: true,
    profile: { select: { displayName: true, avatarMediaId: true } },
  },
};
export const toPerson = (row) =>
  row && {
    id: row.id,
    username: row.username,
    state: row.state,
    isAdmin: row.role === "ADMIN",
    displayName: row.profile?.displayName ?? null,
    avatarMediaId: row.profile?.avatarMediaId ?? null,
  };

// Файл бо роҳи admin: ҳисоби Private ва маводи пинҳон низ кушода мешавад.
const toFile = (m) => ({
  id: m.id,
  url: `/api/admin/media/${m.id}`,
  mimeType: m.displayMimeType ?? m.mimeType,
  poster: m.posterKey ? `/api/admin/media/${m.id}/poster` : null,
  text: m.slideText ?? null,
});

const readers = {
  async POST(db, ids) {
    const rows = await db.post.findMany({
      where: { id: { in: ids } },
      include: { author: person, media: { orderBy: { position: "asc" } } },
    });
    return rows.map((row) => ({
      targetId: row.id,
      type: row.kind === "REEL" ? "REEL" : "POST",
      author: toPerson(row.author),
      text: row.caption,
      media: row.media.filter((m) => m.objectKey).map(toFile),
      hidden: row.state === "HIDDEN",
      createdAt: row.publishedAt ?? row.createdAt,
    }));
  },
  async COMMENT(db, ids) {
    const rows = await db.comment.findMany({
      where: { id: { in: ids } },
      include: { author: person },
    });
    return rows.map((row) => ({
      targetId: row.id,
      type: "COMMENT",
      author: toPerson(row.author),
      text: row.body || row.sticker,
      media: [],
      hidden: row.state === "HIDDEN",
      createdAt: row.createdAt,
    }));
  },
  // Аз чат танҳо нусхаи худи паёми шикоятшуда хонда мешавад, на паёмҳои дигар (043-AC5).
  async MESSAGE(db, ids) {
    const reports = await db.report.findMany({
      where: { kind: "MESSAGE", targetId: { in: ids } },
      distinct: ["targetId"],
      orderBy: [{ targetId: "asc" }, { createdAt: "asc" }],
      select: { targetId: true, snapshot: true, createdAt: true },
    });
    const copies = reports.map((row) => row.snapshot ?? {});
    const [authors, files, gone] = await Promise.all([
      db.account.findMany({
        where: { id: { in: copies.map((c) => c.senderId).filter(Boolean) } },
        ...person,
      }),
      db.media.findMany({
        where: { id: { in: copies.map((c) => c.mediaId).filter(Boolean) } },
      }),
      db.message.findMany({
        where: { id: { in: ids }, unsentAt: { not: null } },
        select: { id: true },
      }),
    ]);
    return reports.map(({ targetId, snapshot, createdAt }) => {
      const file = files.find(({ id }) => id === snapshot?.mediaId);
      return {
        targetId,
        type: "MESSAGE",
        author:
          toPerson(authors.find(({ id }) => id === snapshot?.senderId)) ?? null,
        text:
          snapshot?.body ??
          snapshot?.poll?.question ??
          snapshot?.plan?.title ??
          null,
        media: file?.objectKey ? [toFile(file)] : [],
        hidden: gone.some(({ id }) => id === targetId),
        createdAt: snapshot?.createdAt ?? createdAt,
      };
    });
  },
};

// Маводи шикоятшуда. Ҳазфшуда дар натиҷа нест.
export async function readContent(db, targets) {
  const found = new Map();
  for (const kind of REPORT_KINDS) {
    const ids = targets
      .filter((target) => target.kind === kind)
      .map((target) => target.targetId);
    if (ids.length)
      for (const item of await readers[kind](db, ids))
        found.set(`${kind}:${item.targetId}`, item);
  }
  return ({ kind, targetId }) => found.get(`${kind}:${targetId}`) ?? null;
}

// Admin танҳо файлеро мекушояд, ки аз маводаш шикоят шудааст.
export async function reportedMedia(db, id, poster = false) {
  const media = await db.media.findUnique({ where: { id } });
  const reported =
    media &&
    (await db.report.count({
      where: {
        OR: [
          ...(media.postId ? [{ kind: "POST", targetId: media.postId }] : []),
          { kind: "MESSAGE", snapshot: { path: ["mediaId"], equals: id } },
        ],
      },
    }));
  const objectKey = poster
    ? media?.posterKey
    : (media?.displayKey ?? media?.objectKey);
  if (!reported || !objectKey) throw notFound();
  return {
    objectKey,
    mimeType: poster ? "image/webp" : (media.displayMimeType ?? media.mimeType),
  };
}
