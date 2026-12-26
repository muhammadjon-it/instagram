import { appError } from "../utils/errors.js";

// Кӣ маро қайд ё @mention карда метавонад (R-156). FOLLOWING: касоне, ки ман обунаам.
export const taggable = (actorId) => ({
  OR: [
    { id: actorId },
    { profile: { tagPolicy: "EVERYONE" } },
    {
      profile: { tagPolicy: "FOLLOWING" },
      following: { some: { followingId: actorId, status: "ACCEPTED" } },
    },
  ],
});

// Ҳисобҳое, ки тасдиқи дастӣ мехоҳанд. Қайди беиҷозат 409 мешавад.
export async function requireTaggable(tx, actorId, ids) {
  if (!ids.length) return new Set();
  const rows = await tx.account.findMany({
    where: { AND: [{ id: { in: ids } }, taggable(actorId)] },
    select: { id: true, profile: { select: { tagApproval: true } } },
  });
  if (rows.length !== new Set(ids).size) throw appError(409, "TAG_NOT_ALLOWED");
  return new Set(
    rows
      .filter((row) => row.id !== actorId && row.profile?.tagApproval)
      .map((row) => row.id),
  );
}
