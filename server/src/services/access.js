import { canReadPrivateMedia } from "./permissions.js";

export async function canViewAccount(db, ownerId, viewerId) {
  if (ownerId === viewerId) return true;
  const owner = await db.account.findUnique({
    where: { id: ownerId },
    select: {
      visibility: true,
      followers: {
        where: { followerId: viewerId, status: "ACCEPTED" },
        select: { id: true },
      },
    },
  });
  return (
    Boolean(owner) &&
    canReadPrivateMedia({
      ownerId,
      viewerId,
      visibility: owner.visibility,
      acceptedFollower: owner.followers.length > 0,
    })
  );
}
