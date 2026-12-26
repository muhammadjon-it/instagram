import { notFound } from "../utils/errors.js";
import { canViewAccount } from "./access.js";

// Дидани профили Business (R-126). Барои Personal сабт намешавад: омори он нест.
export async function countProfileView(db, profileId, viewerId) {
  if (profileId === viewerId) return { counted: false };
  if (!(await canViewAccount(db, profileId, viewerId))) {
    const exists = await db.account.count({
      where: { id: profileId, visibility: "PRIVATE", state: "ACTIVE" },
    });
    // Профили пӯшида Personal аст, дигар ҳолатҳо аз номавҷуд фарқ надоранд.
    if (exists) return { counted: false };
    throw notFound();
  }
  const isBusiness = await db.account.count({
    where: { id: profileId, accountType: "BUSINESS" },
  });
  if (isBusiness)
    await db.profileView.create({ data: { profileId, viewerId } });
  return { counted: isBusiness > 0 };
}
