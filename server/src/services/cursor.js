import { invalid } from "../utils/errors.js";

// Ҷойи охирин сатри саҳифа. Сана дар дохили он аст, то баъди нест шудани ҳамон сатр низ рӯйхат давом кунад.
export const toCursor = (row, id, dateField = "createdAt") =>
  `${row[dateField].getTime()}_${id}`;

const filter = (compare) =>
  function (cursor, idField = "id", dateField = "createdAt") {
    if (cursor === undefined || cursor === "") return {};
    const [, time, id] = /^(\d{1,15})_(\w{1,100})$/.exec(cursor) ?? [];
    if (!id) throw invalid("cursor");
    const date = new Date(Number(time));
    return {
      OR: [
        { [dateField]: { [compare]: date } },
        { [dateField]: date, [idField]: { [compare]: id } },
      ],
    };
  };

// Филтри сатрҳои баъд аз cursor, барои тартиби сана desc, idField desc.
export const afterCursor = filter("lt");
// Сатрҳои болотар аз cursor, яъне навтар.
export const beforeCursor = filter("gt");
