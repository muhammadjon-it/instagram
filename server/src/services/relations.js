import { visibleAccount } from "./accountState.js";

// Филтри ҳисоб барои рӯйхат ва шумора: ҳисоби хомӯш ё ҳазфшуда (ADR-0035) ва Block аз ҳар ду тараф (R-123) пинҳон аст.
export const notBlocked = (viewerId) => ({
  ...visibleAccount,
  restrictions: { none: { targetId: viewerId, blocked: true } },
  restrictedBy: { none: { ownerId: viewerId, blocked: true } },
});

// Шарҳе, ки бинанда мебинад ва дар шумора ҳаст: дар интизорӣ ё бо Hidden Words (R-127) танҳо барои нависандааш.
const shown = (viewerId) => ({
  author: notBlocked(viewerId),
  // Шарҳи пинҳонкардаи admin ба ҳеҷ кас намоён нест (043-AC8).
  state: { not: "HIDDEN" },
  OR: [{ state: "VISIBLE", hidden: false }, { authorId: viewerId }],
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
