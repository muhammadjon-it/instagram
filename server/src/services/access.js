import { isVisible } from "./accountState.js";
import { canReadPrivateMedia } from "./permissions.js";
import { notBlocked } from "./relations.js";

// Ҳамон қоидаи canViewAccount ва readPublication ҳамчун филтр, барои тамоми саҳифаи постҳо.
export const viewablePosts = (viewerId) => ({
  OR: [
    { authorId: viewerId },
    {
      state: "PUBLISHED",
      author: {
        ...notBlocked(viewerId),
        OR: [
          { visibility: "PUBLIC" },
          {
            followers: { some: { followerId: viewerId, status: "ACCEPTED" } },
          },
        ],
      },
    },
  ],
});

export async function canViewAccount(db, ownerId, viewerId) {
  if (ownerId === viewerId) return true;
  const block = (where) => ({
    where: { ...where, blocked: true },
    select: { ownerId: true },
  });
  const owner = await db.account.findUnique({
    where: { id: ownerId },
    select: {
      state: true,
      visibility: true,
      followers: {
        where: { followerId: viewerId, status: "ACCEPTED" },
        select: { id: true },
      },
      // Block аз ҳар ду тараф маводро мебандад (R-123).
      restrictions: block({ targetId: viewerId }),
      restrictedBy: block({ ownerId: viewerId }),
    },
  });
  return (
    isVisible(owner) &&
    !owner.restrictions.length &&
    !owner.restrictedBy.length &&
    canReadPrivateMedia({
      ownerId,
      viewerId,
      visibility: owner.visibility,
      acceptedFollower: owner.followers.length > 0,
    })
  );
}
