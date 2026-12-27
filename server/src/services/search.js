import { audioInclude, toAudio, usableAudio } from "./audioAccess.js";
import { placeNames } from "./place.js";
import { Prisma } from "@prisma/client";
import { invalid } from "../utils/errors.js";
import { viewablePosts } from "./access.js";
import { MAX_TAG, toTag } from "./captionLinks.js";
import { afterCursor, toCursor } from "./cursor.js";
import { withExtras } from "./postExtras.js";
import { postInclude, toPostDto } from "./publication.js";

const PAGE = 20;
const GRID = 24;
const TOP = 5;
const MAX_QUERY = 100;
const MAX_OFFSET = 10_000;
// Филтри Posts ва Reels: навъи нашр.
const KINDS = { posts: "POST", reels: "REEL" };
const TYPES = ["top", "accounts", "posts", "reels", "tags", "places", "audio"];

// "@ali" ва "#сафар" бе аломати аввал ҷуста мешаванд.
function readQuery(value) {
  if (typeof value !== "string" || !value.isWellFormed()) throw invalid("q");
  if (value.length > MAX_QUERY) throw invalid("q", "TOO_LONG");
  const text = value.normalize("NFC").trim().replace(/^[@#]/, "").trim();
  if (value.includes("\0")) throw invalid("q");
  if (!value.trim()) throw invalid("q", "REQUIRED");
  return text;
}

export function readTag(value) {
  const tag = typeof value === "string" ? toTag(value) : "";
  if (!/^[\p{L}\p{N}\p{M}_]+$/u.test(tag) || tag.length > MAX_TAG)
    throw invalid("tag");
  return tag;
}

// Тартиби натиҷа аз чанд ченак иборат аст, пас ҷойи саҳифа рақам аст, на сана.
function readOffset(cursor) {
  if (cursor === undefined || cursor === "") return 0;
  if (!/^\d{1,5}$/.test(cursor) || Number(cursor) > MAX_OFFSET)
    throw invalid("cursor");
  return Number(cursor);
}

// Дар LIKE аломатҳои % ва _ маънои махсус доранд.
export const literal = (text) => text.replace(/[\\%_]/g, "\\$&");

const shownPosts = (viewerId, where) => ({
  AND: [
    { state: "PUBLISHED", publishedAt: { not: null } },
    { hiddenFor: { none: { accountId: viewerId } } },
    viewablePosts(viewerId),
    where,
  ],
});

export async function tagCounts(db, viewerId, tags) {
  const rows = await db.postTag.groupBy({
    by: ["tag"],
    where: { tag: { in: tags }, post: shownPosts(viewerId, {}) },
    _count: { postId: true },
  });
  return new Map(rows.map((row) => [row.tag, row._count.postId]));
}

export function createSearchService(db) {
  // Мувофиқат ва тартиб дар база (R-056): username-и пурра, оғози он, обуна, дӯстони умумӣ, номи пурра, обуначиён, ID.
  // Дар ҳар ченак навишти дақиқ аз транслитератсия болотар аст (R-057).
  async function accounts(text, viewerId, offset, limit) {
    const blocked = (id) => Prisma.sql`EXISTS (
      SELECT 1 FROM "Restriction" r WHERE r."blocked" AND (
        (r."ownerId" = ${viewerId} AND r."targetId" = ${id}) OR
        (r."targetId" = ${viewerId} AND r."ownerId" = ${id})))`;
    const own = Prisma.sql`m."id"`;
    const friend = Prisma.sql`f."id"`;
    const rows = await db.$queryRaw`
      WITH q AS (SELECT search_case(${text}) AS plain, search_key(${text}) AS key),
      m AS (
        SELECT a."id", a."username", a."visibility"::text AS "visibility",
          p."displayName", p."avatarMediaId", a."verifiedAt" IS NOT NULL AS "verified",
          q.plain, q.key,
          search_key(a."username") AS ukey,
          search_case(coalesce(p."displayName", '')) AS nplain,
          search_key(coalesce(p."displayName", '')) AS nkey,
          (SELECT f."status" FROM "Follow" f
            WHERE f."followerId" = ${viewerId} AND f."followingId" = a."id") AS "followStatus"
        FROM q, "Account" a LEFT JOIN "Profile" p ON p."accountId" = a."id"
        WHERE a."state" = 'ACTIVE' AND a."role" = 'USER' AND q.key <> '' AND (
          strpos(search_key(a."username"), q.key) > 0 OR
          strpos(search_key(coalesce(p."displayName", '')), q.key) > 0)
      ),
      r AS (
        SELECT m.*,
          (SELECT count(*)::int FROM "Follow" f JOIN "Account" x ON x."id" = f."followerId"
            WHERE f."followingId" = m."id" AND f."status" = 'ACCEPTED' AND x."state" = 'ACTIVE' AND x."role" = 'USER') AS "followerCount",
          -- Дӯстони умумии профили пӯшида танҳо ба обуначии он намоёнанд (R-016).
          CASE WHEN m."id" = ${viewerId} OR (m."visibility" = 'PRIVATE' AND m."followStatus" IS DISTINCT FROM 'ACCEPTED')
            THEN ARRAY[]::text[]
            ELSE ARRAY(SELECT f."username" FROM "Follow" mine
              JOIN "Follow" theirs ON theirs."followerId" = mine."followingId"
                AND theirs."followingId" = m."id" AND theirs."status" = 'ACCEPTED'
              JOIN "Account" f ON f."id" = mine."followingId" AND f."state" = 'ACTIVE' AND f."role" = 'USER'
              WHERE mine."followerId" = ${viewerId} AND mine."status" = 'ACCEPTED' AND NOT ${blocked(friend)}
              ORDER BY f."username") END AS friends
        FROM m WHERE NOT ${blocked(own)}
      )
      SELECT "id", "username", "visibility", "displayName", "avatarMediaId",
        "followStatus", "followerCount", friends, "verified"
      FROM r
      ORDER BY
        CASE WHEN "username" = plain THEN 0 WHEN ukey = key THEN 1 ELSE 2 END,
        CASE WHEN starts_with("username", plain) THEN 0 WHEN starts_with(ukey, key) THEN 1 ELSE 2 END,
        ("followStatus" = 'ACCEPTED') IS TRUE DESC,
        cardinality(friends) DESC,
        CASE WHEN nplain = plain THEN 0 WHEN nkey = key THEN 1 ELSE 2 END,
        "followerCount" DESC,
        "id"
      LIMIT ${limit + 1} OFFSET ${offset}`;
    return rows.map(({ friends, ...row }) => ({
      ...row,
      isMe: row.id === viewerId,
      mutualCount: friends.length,
      mutuals: friends.slice(0, 2),
    }));
  }

  const posts = async (where, viewerId, cursor, limit) => {
    const rows = await db.post.findMany({
      where: {
        AND: [
          shownPosts(viewerId, where),
          afterCursor(cursor, "id", "publishedAt"),
        ],
      },
      orderBy: [{ publishedAt: "desc" }, { id: "desc" }],
      take: limit + 1,
      include: postInclude,
    });
    const page = rows.slice(0, limit);
    return {
      posts: await withExtras(db, viewerId, page.map(toPostDto)),
      nextCursor:
        rows.length > limit
          ? toCursor(page.at(-1), page.at(-1).id, "publishedAt")
          : null,
    };
  };
  const inCaption = (text) => ({
    caption: { contains: literal(text), mode: "insensitive" },
  });

  // Аввал худи ҳамон ҳештег, баъд аз рӯйи шумораи нашрҳои барои бинанда дастрас.
  async function tags(text, viewerId, offset, limit) {
    const tag = toTag(text);
    if (tag.length > MAX_TAG) return [];
    const exact = (await tagCounts(db, viewerId, [tag])).get(tag);
    const first = exact ? [{ tag, postCount: exact }] : [];
    const rows = await db.postTag.groupBy({
      by: ["tag"],
      where: {
        tag: { contains: literal(tag), not: tag },
        post: shownPosts(viewerId, {}),
      },
      _count: { postId: true },
      orderBy: [{ _count: { postId: "desc" } }, { tag: "asc" }],
      skip: Math.max(0, offset - first.length),
      take: limit + 1,
    });
    return [
      ...(offset ? [] : first),
      ...rows.map((row) => ({ tag: row.tag, postCount: row._count.postId })),
    ].slice(0, limit + 1);
  }

  const tracks = async (text, viewerId) =>
    (
      await db.audio.findMany({
        where: {
          AND: [
            { title: { contains: literal(text), mode: "insensitive" } },
            usableAudio(viewerId),
          ],
        },
        include: audioInclude,
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        take: PAGE,
      })
    ).map(toAudio);

  const numbered = (name, rows, offset) => ({
    [name]: rows.slice(0, PAGE),
    nextCursor: rows.length > PAGE ? String(offset + PAGE) : null,
  });

  return {
    async find(viewerId, { q, type = "top", cursor }) {
      if (!TYPES.includes(type)) throw invalid("type");
      const text = readQuery(q);
      if (!text) return { accounts: [], posts: [], tags: [], nextCursor: null };
      if (type === "places")
        return {
          places: await placeNames(db, viewerId, text),
          nextCursor: null,
        };
      if (type === "audio")
        return { audio: await tracks(text, viewerId), nextCursor: null };
      if (Object.hasOwn(KINDS, type))
        return posts(
          { ...inCaption(text), kind: KINDS[type] },
          viewerId,
          cursor,
          GRID,
        );
      const offset = readOffset(cursor);
      if (type === "accounts")
        return numbered(
          "accounts",
          await accounts(text, viewerId, offset, PAGE),
          offset,
        );
      if (type === "tags")
        return numbered(
          "tags",
          await tags(text, viewerId, offset, PAGE),
          offset,
        );
      const [people, found, tagged] = await Promise.all([
        accounts(text, viewerId, 0, TOP),
        posts(inCaption(text), viewerId, undefined, 6),
        tags(text, viewerId, 0, TOP),
      ]);
      return {
        accounts: people.slice(0, TOP),
        posts: found.posts,
        tags: tagged.slice(0, TOP),
        nextCursor: null,
      };
    },
    async tag(value, viewerId, cursor) {
      const tag = readTag(value);
      return {
        tag,
        postCount: (await tagCounts(db, viewerId, [tag])).get(tag) ?? 0,
        ...(await posts({ tags: { some: { tag } } }, viewerId, cursor, GRID)),
      };
    },
  };
}
