import { withTransaction } from "../db/transaction.js";
import { forbidden, invalid, notFound } from "../utils/errors.js";
import { isVisible } from "./accountState.js";
import { logGained } from "./followLog.js";
import { notifyAccepted } from "./notify.js";
import { noEmail, realEmail } from "./emailOwner.js";
import { blocksBetween } from "./restriction.js";

// passwordHash ҳеҷ гоҳ аз ин ҷо намебарояд; email, phone ва language-ро танҳо соҳиб мебинад.
export function toAccount(row, viewerId) {
  return {
    id: row.id,
    username: row.username,
    accountType: row.accountType,
    visibility: row.visibility,
    displayName: row.profile?.displayName ?? null,
    bio: row.profile?.bio ?? null,
    avatarMediaId: row.profile?.avatarMediaId ?? null,
    ...(row.id === viewerId
      ? {
          email: realEmail(row),
          emailVerified: row.emailVerified,
          phone: row.phone,
          role: row.role,
          language: row.profile?.language,
          theme: row.profile?.theme,
          timeZone: row.profile?.timeZone ?? null,
          createdAt: row.createdAt,
        }
      : {}),
  };
}

// R-130: ҳангоми Public шудан дархостҳои интизор қабул мешаванд.
export async function acceptWaiting(tx, id) {
  const accepted = await tx.follow.updateManyAndReturn({
    where: { followingId: id, status: "PENDING" },
    data: { status: "ACCEPTED" },
    select: { followerId: true },
  });
  if (!accepted.length) return;
  const followers = accepted.map((row) => row.followerId);
  await logGained(tx, followers, id);
  await notifyAccepted(tx, followers, id);
}

export function createAccountService(db) {
  return {
    // Route надорад: signup.js онро танҳо баъди тасдиқи почта ё телефон даъват мекунад.
    async create(input) {
      if (
        !input?.username ||
        !(input.email || input.phone) ||
        !input.passwordHash
      )
        throw new Error("INVALID_ACCOUNT_INPUT");
      const row = await db.account.create({
        data: {
          username: input.username,
          email: input.email ?? noEmail(),
          emailVerified: Boolean(input.email),
          phone: input.phone ?? null,
          passwordHash: input.passwordHash,
          birthDate: input.birthDate ? new Date(input.birthDate) : null,
          profile: {
            create: {
              language: input.language ?? "tg",
              displayName: input.displayName ?? null,
            },
          },
        },
        include: { profile: true },
      });
      return toAccount(row, row.id);
    },
    async read(id, viewerId) {
      const row = await db.account.findUnique({
        where: { id },
        include: { profile: true },
      });
      if (
        !row ||
        (id !== viewerId && !isVisible(row)) ||
        (await blocksBetween(db, viewerId, id)).byOther
      )
        throw notFound();
      return toAccount(row, viewerId);
    },
    // About This Account: танҳо моҳу соли сохтан, бе почта ва санаи таваллуд.
    async about(id, viewerId) {
      const row = await db.account.findUnique({
        where: { id },
        include: { profile: true },
      });
      if (!row || (await blocksBetween(db, viewerId, id)).byOther)
        throw notFound();
      const { username, displayName, avatarMediaId } = toAccount(row, viewerId);
      return {
        username,
        displayName,
        avatarMediaId,
        joined: row.createdAt.toISOString().slice(0, 7),
      };
    },
    async setVisibility(id, viewerId, visibility) {
      if (id !== viewerId) throw forbidden();
      if (!["PUBLIC", "PRIVATE"].includes(visibility))
        throw invalid("visibility");
      return withTransaction(db, async (tx) => {
        // Вақти Private: Remix-ҳои маводи ӯ баъди 24 соат нест мешаванд (R-085).
        const { privateSince } = await tx.account.findUniqueOrThrow({
          where: { id },
        });
        const row = await tx.account.update({
          where: { id },
          data: {
            visibility,
            privateSince:
              visibility === "PRIVATE" ? (privateSince ?? new Date()) : null,
          },
          include: { profile: true },
        });
        // Ҳисоби Business танҳо Public аст (ТЗ боби 4).
        if (visibility === "PRIVATE" && row.accountType === "BUSINESS")
          throw invalid("visibility", "BUSINESS_PUBLIC_ONLY");
        if (visibility === "PUBLIC") await acceptWaiting(tx, id);
        return toAccount(row, viewerId);
      });
    },
  };
}
