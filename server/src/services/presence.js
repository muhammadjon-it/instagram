// Active Status (R-102). Баъди баромадан ҳолат то 1 дақиқа Online мемонад (009-AC30).
export const GRACE = 60_000;

// chats: сатрҳои readChats. Ҳолат танҳо вақте дода мешавад, ки ҳарду Active Status-ро фаъол доранд,
// ҳамсуҳбат бинандаро Follow мекунад ё чатро қабул кардааст, ва дар байн Block ё Restrict нест.
export async function readPresence(db, viewerId, chats, online) {
  const open = chats.filter(
    (chat) =>
      (chat.followedBy || chat.otherAcceptedAt) &&
      !chat.restrictedByOther &&
      !chat.blocked &&
      !chat.blockedByOther,
  );
  if (!open.length) return () => null;
  const rows = await db.account.findMany({
    where: {
      id: { in: [viewerId, ...open.map((chat) => chat.otherId)] },
      state: "ACTIVE",
      profile: { activeStatus: true },
    },
    select: { id: true, lastActiveAt: true },
  });
  if (!rows.some((row) => row.id === viewerId)) return () => null;
  const found = new Map(
    rows.map(({ id, lastActiveAt }) => [
      id,
      {
        online:
          online(id) ||
          Boolean(lastActiveAt && Date.now() - lastActiveAt < GRACE),
        lastActiveAt,
      },
    ]),
  );
  return (id) => (id === viewerId ? null : (found.get(id) ?? null));
}
