// Агар мо аллакай дар дохили транзаксия бошем (tx $transaction надорад), ҳамонро истифода мебарем.
export async function withTransaction(db, work) {
  if (!db) throw new TypeError("database client is required");
  return typeof db.$transaction === "function"
    ? db.$transaction((tx) => work(tx))
    : work(db);
}
