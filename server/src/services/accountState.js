// Ягона қоидаи намоёнӣ: ҳисоби хомӯш, дар интизори ҳазф ва ҳазфшуда барои дигарон вуҷуд надорад (ADR-0035).
// Ҳар рӯйхати нав бояд ҳамин шартро дар муаллиф ё одам истифода барад.
// Admin низ барои ҳеҷ кас намоён нест (043-AC17).
export const visibleAccount = { state: "ACTIVE", role: "USER" };
// Дар select ҳам state ва ҳам role лозим аст.
export const isVisible = (account) =>
  account?.state === "ACTIVE" && account.role === "USER";

export const DELETE_DAYS = 30;
export const deletionDate = (now) =>
  new Date(now.getTime() + DELETE_DAYS * 24 * 60 * 60_000);

// Оё бо ин ҳисоб ҳанӯз ворид шудан мумкин аст?
export const canEnter = (account, now) =>
  Boolean(account) &&
  !["DELETED", "BANNED"].includes(account.state) &&
  !(account.state === "DELETING" && account.deleteAt <= now);

// Сатрро то анҷоми транзаксия қулф мекунад: вуруд, ивази парол ва ҳазф пайи ҳам мераванд.
export async function lockAccount(tx, id) {
  await tx.$queryRaw`SELECT "id" FROM "Account" WHERE "id" = ${id} FOR UPDATE`;
  return tx.account.findUnique({ where: { id }, include: { profile: true } });
}
