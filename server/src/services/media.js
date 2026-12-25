import { canViewAccount } from "./access.js";
import { isVisible } from "./accountState.js";
import { viewableStories } from "./storyAccess.js";
import { appError, forbidden } from "../utils/errors.js";

// Файл танҳо тавассути маводе кушода мешавад, ки бинанда ҳуқуқи дидани онро дорад.
export async function readableMedia(db, id, viewerId) {
  const live = { state: "PUBLISHED" };
  const media = await db.media.findUnique({
    where: { id },
    include: {
      post: { select: { state: true } },
      reels: { where: live, select: { id: true }, take: 1 },
      stories: {
        where: viewableStories(viewerId),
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
          state: true,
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
      isVisible(media.owner) &&
      media.owner.profile?.avatarMediaId === id &&
      !media.owner.restrictions.length;
    // Қоидаи Story (24 соат, Close Friends, Highlight) дар худи дархост санҷида шуд.
    if (!isAvatar && !media.messages.length && !media.stories.length) {
      const isPublic =
        media.post?.state === live.state || media.reels.length > 0;
      if (!isPublic) throw forbidden();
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
