import { withTransaction } from "../db/transaction.js";
import { appError, forbidden } from "../utils/errors.js";
import { notify } from "./notify.js";
import { notBlocked } from "./relations.js";
import { activeStories, requireActive } from "./storyAccess.js";

const BATCH = 100;

// Ёдраскунии Countdown (R-158). at нусхаи вақти стикер аст, таҳрири Story онро нав мекунад.
export async function setReminder(db, accountId, storyId, elementId, on) {
  if (!on) {
    await db.storyReminder.deleteMany({ where: { elementId, accountId } });
    return { id: elementId, reminded: false };
  }
  await requireActive(db, storyId, accountId);
  const element = await db.storyElement.findFirst({
    where: { id: elementId, storyId, kind: "COUNTDOWN" },
  });
  if (!element) throw forbidden();
  const at = new Date(element.data.endsAt);
  if (at <= new Date()) throw appError(409, "COUNTDOWN_ENDED");
  await db.storyReminder.createMany({
    data: [{ elementId, accountId, at }],
    skipDuplicates: true,
  });
  return { id: elementId, reminded: true };
}

// Сатри ёдраскунӣ ва огоҳинома дар як транзаксия: такрори кор огоҳиномаи дуюм намесозад.
export async function sendReminders(db, now = new Date()) {
  const due = await db.storyReminder.findMany({
    where: { at: { lte: now } },
    orderBy: { at: "asc" },
    take: BATCH,
    include: { element: { select: { storyId: true, story: true } } },
  });
  for (const { elementId, accountId, element } of due)
    await withTransaction(db, async (tx) => {
      const { count } = await tx.storyReminder.deleteMany({
        where: { elementId, accountId, at: { lte: now } },
      });
      if (!count) return;
      const { authorId } = element.story;
      const open = await tx.account.count({
        where: {
          AND: [
            { id: authorId },
            notBlocked(accountId),
            {
              OR: [
                { visibility: "PUBLIC" },
                {
                  followers: {
                    some: { followerId: accountId, status: "ACCEPTED" },
                  },
                },
              ],
            },
          ],
        },
      });
      if (!open) return;
      // Story-и муҳлатгузашта кушода намешавад: огоҳинома ба профил мебарад.
      const active = await tx.story.count({
        where: { AND: [{ id: element.storyId }, activeStories(accountId)] },
      });
      await notify(tx, accountId, {
        kind: "COUNTDOWN",
        actorId: authorId,
        storyId: active ? element.storyId : null,
        targetKey: elementId,
      });
    });
}
