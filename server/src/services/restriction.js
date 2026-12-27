import { withTransaction } from "../db/transaction.js";
import { invalid, notFound } from "../utils/errors.js";
import { isVisible } from "./accountState.js";
import { dropFromChannels } from "./channel.js";
import { dropShared } from "./collab.js";
import { dropFromLists } from "./peopleLists.js";
import { dropFollows } from "./followLog.js";
import { withdrawFollow } from "./notify.js";
import { listPeople } from "./people.js";

const FLAGS = ["blocked", "restricted", "mutedPosts", "mutedStories"];
export const toRestriction = (row) =>
  Object.fromEntries(FLAGS.map((flag) => [flag, row?.[flag] ?? false]));

// Кӣ киро бастааст: { byViewer, byOther }
export async function blocksBetween(db, viewerId, otherId) {
  const rows = await db.restriction.findMany({
    where: {
      blocked: true,
      OR: [
        { ownerId: viewerId, targetId: otherId },
        { ownerId: otherId, targetId: viewerId },
      ],
    },
    select: { ownerId: true },
  });
  return {
    byViewer: rows.some((row) => row.ownerId === viewerId),
    byOther: rows.some((row) => row.ownerId === otherId),
  };
}

// Block, Restrict ва Mute (R-123). Таъсири Restrict ба шарҳ ва паём дар 006 ва 009,
// таъсири Mute ба лента ва Story дар 004 ва 008 аз ҳамин ҷадвал хонда мешавад.
export function createRestrictionService(db) {
  return {
    async update(ownerId, targetId, input) {
      if (ownerId === targetId) throw invalid("targetId");
      const data = {};
      for (const flag of FLAGS) {
        if (input[flag] === undefined) continue;
        if (typeof input[flag] !== "boolean") throw invalid(flag);
        data[flag] = input[flag];
      }
      if (!Object.keys(data).length) throw invalid("restriction");
      return withTransaction(db, async (tx) => {
        // Обунаи ҳамзамон ҳамин сатрро қулф мекунад (follow.js), пас баъди Block обуна намемонад.
        const found =
          await tx.$queryRaw`SELECT "id", "state"::text AS "state", "role"::text AS "role" FROM "Account" WHERE "id" IN (${ownerId}, ${targetId}) ORDER BY "id" FOR NO KEY UPDATE`;
        if (found.length !== 2 || !found.every(isVisible)) throw notFound();
        const { byOther } = await blocksBetween(tx, ownerId, targetId);
        // Касе, ки маро бастааст, барои ман вуҷуд надорад.
        if (byOther && !data.blocked) throw notFound();
        const row = await tx.restriction.upsert({
          where: { ownerId_targetId: { ownerId, targetId } },
          create: { ownerId, targetId, ...data },
          update: data,
        });
        if (data.blocked) {
          await dropFollows(tx, {
            OR: [
              { followerId: ownerId, followingId: targetId },
              { followerId: targetId, followingId: ownerId },
            ],
          });
          await tx.closeFriend.deleteMany({
            where: {
              OR: [
                { ownerId, friendId: targetId },
                { ownerId: targetId, friendId: ownerId },
              ],
            },
          });
          await dropShared(tx, ownerId, targetId);
          await dropFromLists(tx, ownerId, targetId);
          await dropFromChannels(tx, ownerId, targetId);
          await withdrawFollow(tx, ownerId, targetId);
          await withdrawFollow(tx, targetId, ownerId);
        }
        return toRestriction(row);
      });
    },
    blocked(ownerId, query) {
      return listPeople(db, {
        model: "restriction",
        person: "target",
        where: { ownerId, blocked: true },
        viewerId: ownerId,
        hideBlocked: false,
        query,
      });
    },
  };
}
