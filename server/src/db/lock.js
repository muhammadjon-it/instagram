// Амалҳои ҳамзамон бо як калид пайи ҳам иҷро мешаванд. Қулф бо анҷоми транзаксия кушода мешавад.
export const lock = (tx, key) =>
  tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${key}, 0))`;
