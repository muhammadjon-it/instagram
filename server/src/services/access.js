import { isVisible } from "./accountState.js";
import { canReadPrivateMedia } from "./permissions.js";
import { notBlocked } from "./relations.js";

// Ҳисобе, ки маводаш барои бинанда кушода аст.
export const openAccount = (viewerId) => ({
  ...notBlocked(viewerId),
  OR: [
    { visibility: "PUBLIC" },
    { followers: { some: { followerId: viewerId, status: "ACCEPTED" } } },
  ],
});

// Remix видеои аслиро дар дохили худ дорад, пас то бойгонӣ, Private ё Block-и асл барои ҳама пинҳон аст,
// ҳатто барои муаллифи худи Remix (R-085, ADR-0038).
export const remixOpen = (viewerId) => ({
  OR: [
    { remixOfId: null },
    {
      remixOf: {
        state: "PUBLISHED",
        author: { visibility: "PUBLIC", ...notBlocked(viewerId) },
      },
    },
  ],
});

// Ягона қоидаи «кӣ пост ё Reel-ро мебинад». Draft-ро танҳо services/reel.js мекушояд.
export const viewablePosts = (viewerId) => ({
  AND: [
    { state: { notIn: ["DRAFT", "HIDDEN"] } },
    remixOpen(viewerId),
    // Trial Reel-ро обуначиён намебинанд, то муаллиф онро ба ҳама кушояд (R-170).
    {
      OR: [
        { trial: false },
        { authorId: viewerId },
        {
          author: {
            followers: {
              none: { followerId: viewerId, status: "ACCEPTED" },
            },
          },
        },
      ],
    },
    {
      OR: [
        { authorId: viewerId },
        { state: "PUBLISHED", author: openAccount(viewerId) },
      ],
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
      role: true,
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
