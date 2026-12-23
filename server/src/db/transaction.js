export async function withTransaction(db, work) {
  if (!db || typeof db.$transaction !== 'function') throw new TypeError('database client is required');
  return db.$transaction((tx) => work(tx));
}
