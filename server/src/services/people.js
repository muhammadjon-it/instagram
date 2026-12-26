import { invalid } from "../utils/errors.js";
import { visibleAccount } from "./accountState.js";
import { afterCursor, toCursor } from "./cursor.js";
import { notBlocked } from "./relations.js";

const PAGE = 30;

function readSearch(value) {
  if (value === undefined) return "";
  if (value.length > 100) throw invalid("q");
  return value.trim();
}

const byText = (text) =>
  text
    ? {
        OR: [
          { username: { contains: text, mode: "insensitive" } },
          { profile: { displayName: { contains: text, mode: "insensitive" } } },
        ],
      }
    : {};

// Рӯйхати ҳисобҳо аз рӯйи ном бо ҷустуҷӯ: Close Friends ва Favorites.
export async function listByName(db, ownerId, where, { q = "", cursor = "" }) {
  const text = readSearch(q);
  if (cursor && !/^[a-z0-9._]{1,100}$/.test(cursor)) throw invalid("cursor");
  const rows = await db.account.findMany({
    where: {
      AND: [
        { id: { not: ownerId }, username: { gt: cursor } },
        notBlocked(ownerId),
        where,
        byText(text),
      ],
    },
    orderBy: { username: "asc" },
    take: PAGE + 1,
    select: {
      id: true,
      username: true,
      profile: { select: { displayName: true, avatarMediaId: true } },
    },
  });
  const page = rows.slice(0, PAGE);
  return {
    accounts: page.map((row) => ({
      id: row.id,
      username: row.username,
      displayName: row.profile?.displayName ?? null,
      avatarMediaId: row.profile?.avatarMediaId ?? null,
    })),
    nextCursor: rows.length > PAGE ? page.at(-1).username : null,
  };
}

// Рӯйхати одамон бо саҳифаҳо ва ҷустуҷӯ: обуначиён, обунаҳо, дархостҳо, басташудаҳо.
// person: номи алоқа ба ҳисоби дигар дар ҷадвали model.
export async function listPeople(
  db,
  { model, person, where, viewerId, hideBlocked = true, query = {} },
) {
  const text = readSearch(query.q);
  const personId = `${person}Id`;
  const account = {
    ...visibleAccount,
    ...(hideBlocked
      ? {
          restrictions: { none: { targetId: viewerId, blocked: true } },
          restrictedBy: { none: { ownerId: viewerId, blocked: true } },
        }
      : {}),
    ...byText(text),
  };
  const rows = await db[model].findMany({
    where: {
      ...where,
      [person]: account,
      ...afterCursor(query.cursor, personId),
    },
    orderBy: [{ createdAt: "desc" }, { [personId]: "desc" }],
    take: PAGE + 1,
    select: {
      createdAt: true,
      [person]: {
        select: {
          id: true,
          username: true,
          visibility: true,
          profile: { select: { displayName: true, avatarMediaId: true } },
          followers: {
            where: { followerId: viewerId },
            select: { status: true },
          },
        },
      },
    },
  });
  const page = rows.slice(0, PAGE);
  const items = page.map(({ [person]: a }) => ({
    id: a.id,
    username: a.username,
    visibility: a.visibility,
    displayName: a.profile?.displayName ?? null,
    avatarMediaId: a.profile?.avatarMediaId ?? null,
    isMe: a.id === viewerId,
    followStatus: a.followers[0]?.status ?? null,
  }));
  return {
    items,
    nextCursor:
      rows.length > PAGE ? toCursor(page.at(-1), items.at(-1).id) : null,
  };
}
