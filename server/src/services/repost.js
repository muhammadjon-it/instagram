import { withTransaction } from "../db/transaction.js";
import { forbidden } from "../utils/errors.js";
import { canViewAccount, remixOpen } from "./access.js";
import { readText } from "./caption.js";
import { afterCursor, toCursor } from "./cursor.js";
import { notify, withdraw } from "./notify.js";
import { withExtra, withExtras } from "./postExtras.js";
import { postInclude, readPublication, toPostDto } from "./publication.js";
import { notBlocked } from "./relations.js";

const PAGE = 24;
const MAX_NOTE = 60;

// Агар пост бойгонӣ ё муаллиф Private шавад, бознашр барои ҳама, ҳатто барои худи корбар, пинҳон мешавад.
const shown = (accountId, viewerId) => ({
  accountId,
  post: {
    ...remixOpen(viewerId),
    state: "PUBLISHED",
    author: { visibility: "PUBLIC", ...notBlocked(viewerId) },
  },
});
export const hasReposts = async (db, accountId, viewerId) =>
  Boolean(
    await db.repost.findFirst({
      where: shown(accountId, viewerId),
      select: { postId: true },
    }),
  );

// Бознашр танҳо ба пости аслӣ ишора мекунад, файлҳоро нусха намекунад (R-042).
export function createRepostService(db) {
  return {
    async add(accountId, input) {
      const postId = String(input.postId);
      const note =
        input.note === undefined || input.note === null
          ? null
          : readText(input.note, "note", MAX_NOTE);
      const post = await readPublication(db, postId, accountId);
      if (!post.canRepost) throw forbidden();
      await withTransaction(db, async (tx) => {
        // Манъи ҳамзамон ин бознашрро намегузаронад (R-196).
        const [row] =
          await tx.$queryRaw`SELECT "repostsOff" FROM "Post" WHERE "id" = ${postId} FOR SHARE`;
        if (!row || row.repostsOff) throw forbidden();
        await tx.repost.upsert({
          where: { accountId_postId: { accountId, postId } },
          create: { accountId, postId, note },
          update: input.note === undefined ? {} : { note },
        });
        await notify(tx, post.authorId, {
          kind: "REPOST",
          actorId: accountId,
          postId,
        });
      });
      const { repostCount, viewer } = await withExtra(db, accountId, post);
      return {
        postId,
        reposted: true,
        repostCount,
        note: viewer.repostNote,
      };
    },
    async remove(postId, accountId) {
      await withTransaction(db, async (tx) => {
        await tx.repost.deleteMany({ where: { postId, accountId } });
        await withdraw(tx, { kind: "REPOST", actorId: accountId, postId });
      });
      return { postId, reposted: false };
    },
    async list(accountId, viewerId, cursor) {
      if (!(await canViewAccount(db, accountId, viewerId))) throw forbidden();
      const rows = await db.repost.findMany({
        where: {
          ...shown(accountId, viewerId),
          ...afterCursor(cursor, "postId"),
        },
        orderBy: [{ createdAt: "desc" }, { postId: "desc" }],
        take: PAGE + 1,
        include: { post: { include: postInclude } },
      });
      const page = rows.slice(0, PAGE);
      const posts = await withExtras(
        db,
        viewerId,
        page.map((row) => toPostDto(row.post)),
      );
      return {
        reposts: page.map(({ note, createdAt }, i) => ({
          note,
          createdAt,
          post: posts[i],
        })),
        nextCursor:
          rows.length > PAGE ? toCursor(page.at(-1), page.at(-1).postId) : null,
      };
    },
  };
}
