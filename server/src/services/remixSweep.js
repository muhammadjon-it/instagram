import { withTransaction } from "../db/transaction.js";
import { deletePosts } from "./postFiles.js";

const DAY = 24 * 60 * 60_000;

// Ҳисоби асл зиёда аз 24 соат Private аст: Remix-ҳои он бо файлҳояшон нест мешаванд (R-085, 010-AC30).
export async function removeLostRemixes(db, now) {
  return withTransaction(db, (tx) =>
    deletePosts(tx, {
      remixOf: {
        author: {
          visibility: "PRIVATE",
          privateSince: { lte: new Date(now.getTime() - DAY) },
        },
      },
    }),
  );
}
