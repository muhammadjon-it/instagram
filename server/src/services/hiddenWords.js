import { withTransaction } from "../db/transaction.js";
import { invalid } from "../utils/errors.js";

const MAX_WORDS = 100;
const MAX_LENGTH = 50;

const clean = (text) =>
  text.normalize("NFC").replace(/\s+/g, " ").trim().toLowerCase();
const LETTER = "[\\p{L}\\p{N}\\p{M}_]";
const isLetter = (char) => new RegExp(LETTER, "u").test(char);

// Калимаи пурра, на қисми калимаи дигар. Аломат ё emoji ҳудуд надорад (012-AC36).
const pattern = (word) => {
  const chars = [...word];
  return (
    (isLetter(chars[0]) ? `(?<!${LETTER})` : "") +
    word.replace(/[\\^$.*+?()[\]{}|/-]/g, "\\$&") +
    (isLetter(chars.at(-1)) ? `(?!${LETTER})` : "")
  );
};

// Функсияи санҷиши матн барои рӯйхати калимаҳо.
export function wordFilter(words) {
  if (!words.length) return () => false;
  const found = new RegExp(words.map(pattern).join("|"), "u");
  return (text) => text !== null && found.test(clean(text));
}

export const readFilter = async (tx, ownerId) =>
  wordFilter(
    (
      await tx.hiddenWord.findMany({
        where: { ownerId },
        select: { word: true },
      })
    ).map((row) => row.word),
  );

// Матни нав барои ownerId: оё калимаи пинҳони ӯро дорад?
// Қулф: тағйири ҳамзамони рӯйхат ин матнро низ мебинад.
export async function hasHiddenWord(tx, ownerId, text) {
  await tx.$queryRaw`SELECT "id" FROM "Account" WHERE "id" = ${ownerId} FOR KEY SHARE`;
  return (await readFilter(tx, ownerId))(text);
}

// Рӯйхат иваз шуд: шарҳҳои зери маводи соҳиб ва паёмҳои ба ӯ омада аз нав санҷида мешаванд.
async function recheck(tx, ownerId) {
  const isHidden = await readFilter(tx, ownerId);
  const changed = (rows, field) =>
    [true, false].map((value) => ({
      ids: rows
        .filter((row) => row[field] !== value && isHidden(row.body) === value)
        .map((row) => row.id),
      data: { [field]: value },
    }));
  const comments = await tx.comment.findMany({
    where: { post: { authorId: ownerId }, authorId: { not: ownerId } },
    select: { id: true, body: true, hidden: true },
  });
  const messages = await tx.message.findMany({
    where: {
      senderId: { not: ownerId },
      conversation: { participants: { some: { accountId: ownerId } } },
      body: { not: null },
    },
    select: { id: true, body: true, flagged: true },
  });
  for (const { ids, data } of changed(comments, "hidden"))
    await tx.comment.updateMany({ where: { id: { in: ids } }, data });
  for (const { ids, data } of changed(messages, "flagged"))
    await tx.message.updateMany({ where: { id: { in: ids } }, data });
}

// Hidden Words (R-127): рӯйхатро танҳо соҳиб мебинад, нависанда хабар намеёбад.
export function createHiddenWordsService(db) {
  const list = async (client, ownerId) => ({
    words: await client.hiddenWord.findMany({
      where: { ownerId },
      orderBy: { word: "asc" },
      select: { id: true, word: true },
    }),
  });
  const change = (ownerId, work) =>
    withTransaction(db, async (tx) => {
      await tx.$queryRaw`SELECT "id" FROM "Account" WHERE "id" = ${ownerId} FOR UPDATE`;
      await work(tx);
      await recheck(tx, ownerId);
      return list(tx, ownerId);
    });
  return {
    list: (ownerId) => list(db, ownerId),
    async add(ownerId, words) {
      if (
        !Array.isArray(words) ||
        !words.every(
          (word) =>
            typeof word === "string" &&
            word.isWellFormed() &&
            !word.includes("\0"),
        )
      )
        throw invalid("words");
      const wanted = [...new Set(words.map(clean).filter(Boolean))];
      if (!wanted.length) throw invalid("words", "REQUIRED");
      if (wanted.some((word) => [...word].length > MAX_LENGTH))
        throw invalid("words", "TOO_LONG");
      return change(ownerId, async (tx) => {
        await tx.hiddenWord.createMany({
          data: wanted.map((word) => ({ ownerId, word })),
          skipDuplicates: true,
        });
        if ((await tx.hiddenWord.count({ where: { ownerId } })) > MAX_WORDS)
          throw invalid("words", "MAX");
      });
    },
    remove: (ownerId, id) =>
      change(ownerId, (tx) =>
        tx.hiddenWord.deleteMany({ where: { id, ownerId } }),
      ),
  };
}
