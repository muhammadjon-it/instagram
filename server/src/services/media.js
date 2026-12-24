import { canViewAccount } from "./access.js";
import { appError, forbidden } from "../utils/errors.js";

// Файл танҳо тавассути маводе кушода мешавад, ки бинанда ҳуқуқи дидани онро дорад.
export async function readableMedia(db, id, viewerId) {
  const live = { state: "PUBLISHED" };
  const media = await db.media.findUnique({
    where: { id },
    include: {
      posts: { where: live, select: { id: true }, take: 1 },
      reels: { where: live, select: { id: true }, take: 1 },
      stories: {
        where: { ...live, expiresAt: { gt: new Date() } },
        select: { id: true },
        take: 1,
      },
      messages: {
        where: {
          conversation: { participants: { some: { accountId: viewerId } } },
        },
        select: { id: true },
        take: 1,
      },
      owner: {
        select: {
          profile: { select: { avatarMediaId: true } },
          restrictions: {
            where: { targetId: viewerId, blocked: true },
            select: { ownerId: true },
          },
        },
      },
    },
  });
  if (!media) throw forbidden();
  if (media.ownerId !== viewerId) {
    // Касе, ки бинандаро бастааст, аксашро низ нишон намедиҳад (R-123).
    const isAvatar =
      media.owner.profile?.avatarMediaId === id &&
      !media.owner.restrictions.length;
    if (!isAvatar && !media.messages.length) {
      if (!media.posts.length && !media.reels.length && !media.stories.length)
        throw forbidden();
      if (!(await canViewAccount(db, media.ownerId, viewerId)))
        throw forbidden();
    }
  }
  if (media.state !== "PUBLISHED") throw appError(409, "MEDIA_NOT_READY");
  return {
    objectKey: media.displayKey ?? media.objectKey,
    mimeType: media.displayMimeType ?? media.mimeType,
  };
}
