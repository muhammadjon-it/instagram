import { withTransaction } from "../db/transaction.js";
import { appError, invalid } from "../utils/errors.js";
import { findPost, lockOwn } from "./post.js";
import { keysOf, mediaKeys } from "./postFiles.js";

const READY = ["PUBLISHED", "ARCHIVED", "SCHEDULED"];

// Слайдҳо баъди нашр (R-193, ADR-0042). ids: он чи мемонад, бо тартиби нав. Файли нав қабул намешавад.
// Калидҳои файлҳои гирифташударо медиҳад: онҳо танҳо баъди commit нест мешаванд.
export async function saveSlides(db, authorId, id, ids) {
  if (!Array.isArray(ids) || !ids.length || new Set(ids).size !== ids.length)
    throw invalid("slides");
  return withTransaction(db, async (tx) => {
    const { state } = await lockOwn(tx, authorId, id);
    if (!READY.includes(state)) throw appError(409, "MEDIA_NOT_READY");
    const files = await tx.media.findMany({
      where: { postId: id },
      select: { ...mediaKeys, coverImageId: true },
    });
    const known = new Set(files.map((file) => file.id));
    if (!ids.every((one) => known.has(one))) throw invalid("slides");
    const gone = files.filter((file) => !ids.includes(file.id));
    const covers = await tx.media.findMany({
      where: { id: { in: gone.map((f) => f.coverImageId).filter(Boolean) } },
      select: mediaKeys,
    });
    const removed = [...gone, ...covers];
    const removedIds = removed.map((file) => file.id);
    await tx.postPerson.deleteMany({
      where: { postId: id, mediaId: { in: removedIds } },
    });
    await tx.media.deleteMany({ where: { id: { in: removedIds } } });
    // Ду қадам: (postId, position) ягона аст.
    await tx.media.updateMany({
      where: { postId: id },
      data: { position: { increment: 1000 } },
    });
    for (const [position, one] of ids.entries())
      await tx.media.update({ where: { id: one }, data: { position } });
    return { post: await findPost(tx, id), keys: keysOf(removed) };
  });
}
