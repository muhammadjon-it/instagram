// Block аз ҳар ду тараф одамонро аз ҳамдигар пинҳон мекунад (R-123): филтри ҳисоб барои рӯйхат ва шумора.
export const notBlocked = (viewerId) => ({
  restrictions: { none: { targetId: viewerId, blocked: true } },
  restrictedBy: { none: { ownerId: viewerId, blocked: true } },
});

// Шарҳе, ки бинанда мебинад ва дар шумора ҳаст: дар интизорӣ танҳо барои нависандааш.
const shown = (viewerId) => ({
  author: notBlocked(viewerId),
  OR: [{ state: "VISIBLE" }, { authorId: viewerId }],
});
// Ҷавоб бо шарҳи асосии худ пинҳон мешавад.
export const countedComments = (viewerId) => ({
  AND: [
    shown(viewerId),
    { OR: [{ parentId: null }, { parent: shown(viewerId) }] },
  ],
});

// Муаллифи пост ин шахсро Restrict кардааст: шарҳи навааш иҷозат мехоҳад.
export const isRestricted = async (db, ownerId, targetId) =>
  Boolean(
    await db.restriction.findFirst({
      where: { ownerId, targetId, restricted: true },
      select: { ownerId: true },
    }),
  );
