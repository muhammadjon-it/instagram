import { forbidden } from "../utils/errors.js";
import { openAccount } from "./access.js";
import { notBlocked } from "./relations.js";

// Ягона қоидаи «кӣ эфирро мебинад» (R-138, 015-AC9). Саҳифа, шарҳ, корти Direct, навор, огоҳинома
// ва худи видео аз ҳамин филтр мегузаранд. Касе, ки хориҷ шуд, барнамегардад (015-AC17).
export const viewableLives = (viewerId) => ({
  OR: [
    { ownerId: viewerId },
    {
      owner: openAccount(viewerId),
      viewers: { none: { accountId: viewerId, removedAt: { not: null } } },
      AND: {
        OR: [
          { audience: "ALL" },
          { owner: { closeFriends: { some: { friendId: viewerId } } } },
        ],
      },
    },
  ],
});

export async function requireLive(db, id, viewerId, extra) {
  const live = await db.live.findFirst({
    where: { AND: [{ id }, viewableLives(viewerId)] },
    ...extra,
  });
  if (!live) throw forbidden();
  return live;
}

// Ҳамон қоида аз тарафи эфир: аз ин ҳисобҳо кадомаш ҳанӯз ҳуқуқ дорад.
export async function allowedAccounts(db, live, ids) {
  if (!ids.length) return new Set();
  const rows = await db.account.findMany({
    where: {
      AND: [
        { id: { in: ids } },
        notBlocked(live.ownerId),
        live.audience === "CLOSE_FRIENDS"
          ? { closeFriendOf: { some: { ownerId: live.ownerId } } }
          : {},
        { liveViews: { none: { liveId: live.id, removedAt: { not: null } } } },
      ],
    },
    select: { id: true },
  });
  return new Set(rows.map((row) => row.id));
}

// Аз ин ҳисобҳо кадомаш бо accountId Block дорад (аз ҳар тараф).
export async function blockedWith(db, accountId, ids) {
  if (!ids.length) return new Set();
  const rows = await db.restriction.findMany({
    where: {
      blocked: true,
      OR: [
        { ownerId: accountId, targetId: { in: ids } },
        { targetId: accountId, ownerId: { in: ids } },
      ],
    },
    select: { ownerId: true, targetId: true },
  });
  return new Set(
    rows.map((row) => (row.ownerId === accountId ? row.targetId : row.ownerId)),
  );
}

// Эфири зиндаи ҳисоб барои нишонаи LIVE дар профил ва навори Stories.
export const activeLives = (db, viewerId, owner) =>
  db.live.findMany({
    where: {
      AND: [{ status: "LIVE", owner }, viewableLives(viewerId)],
    },
    orderBy: [{ startedAt: "desc" }, { id: "desc" }],
    take: 30,
    select: {
      id: true,
      owner: {
        select: {
          id: true,
          username: true,
          profile: { select: { displayName: true, avatarMediaId: true } },
        },
      },
    },
  });
