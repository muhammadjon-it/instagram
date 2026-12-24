import { invalid } from "../utils/errors.js";

// Ҷойи охирин сатри саҳифа. Сана дар дохили он аст, то баъди нест шудани ҳамон сатр низ рӯйхат давом кунад.
export const toCursor = (row, id) => `${row.createdAt.getTime()}_${id}`;

// Филтри сатрҳои баъд аз cursor, барои тартиби createdAt desc, idField desc.
export function afterCursor(cursor, idField = "id") {
  if (cursor === undefined || cursor === "") return {};
  const [, time, id] = /^(\d{1,15})_(\w{1,100})$/.exec(cursor) ?? [];
  if (!id) throw invalid("cursor");
  const createdAt = new Date(Number(time));
  return {
    OR: [
      { createdAt: { lt: createdAt } },
      { createdAt, [idField]: { lt: id } },
    ],
  };
}
