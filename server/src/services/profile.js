import { viewablePosts } from "./access.js";
import { canViewAccount } from "./access.js";
import { afterCursor } from "./cursor.js";
import { toCursor } from "./cursor.js";
import { withExtras } from "./postExtras.js";
import { postInclude } from "./publication.js";
import { toPostDto } from "./publication.js";
import { forbidden, invalid, notFound } from "../utils/errors.js";
import { remixOpen } from "./access.js";
import { isVisible, visibleAccount } from "./accountState.js";
import { readNote } from "./note.js";
import { publicBusiness } from "./business.js";
import { canReadPrivateMedia } from "./permissions.js";
import { toRestriction } from "./restriction.js";
import { hasReposts } from "./repost.js";
import { activeLives } from "./liveAccess.js";
import { readRings } from "./storyAccess.js";

const LANGUAGES = new Set(["tg", "ru", "en"]);
const MAX_LINKS = 5;
const CONTROL = /\p{Cc}/u;
// Дар тавсиф сатри нав иҷозат аст.
const CONTROL_EXCEPT_NEWLINE = /[^\P{Cc}\n]/u;

function readText(value, field, max, control) {
  if (value === null) return null;
  if (typeof value !== "string") throw invalid(field);
  const text = value.replaceAll("\r\n", "\n").trim();
  if (text.length > max) throw invalid(field, "TOO_LONG");
  if (control.test(text) || !text.isWellFormed()) throw invalid(field);
  return text || null;
}

// "example.com" → "https://example.com/". Танҳо http ва https: "javascript:" рад мешавад.
export function readLink(value, field) {
  if (typeof value !== "string") throw invalid(field);
  const text = value.trim();
  const url = URL.parse(
    /^[a-z][a-z\d+.-]*:(?!\d)/i.test(text) ? text : `https://${text}`,
  );
  if (
    !url ||
    !["http:", "https:"].includes(url.protocol) ||
    !/[^.]\.[^.]/.test(url.hostname) ||
    url.username ||
    url.password
  )
    throw invalid(field);
  if (url.href.length > 300) throw invalid(field, "TOO_LONG");
  return url.href;
}

function readLinks(value) {
  if (!Array.isArray(value)) throw invalid("links");
  if (value.length > MAX_LINKS) throw invalid("links", "TOO_MANY");
  return [...new Set(value.map((item) => readLink(item, "links")))];
}

async function readAvatar(db, value, accountId) {
  if (value === null) return null;
  if (typeof value !== "string") throw invalid("avatarMediaId");
  const media = await db.media.findUnique({ where: { id: value } });
  if (media?.ownerId !== accountId) throw forbidden();
  if (media.kind !== "avatar" || media.state !== "PUBLISHED")
    throw invalid("avatarMediaId");
  return value;
}

// Постҳое, ки дар онҳо ин ҳисоб қайд шудааст ва бинанда онҳоро мебинад (017-AC7).
const taggedPosts = (accountId, viewerId) => ({
  AND: [
    { state: "PUBLISHED", people: { some: { accountId } } },
    viewablePosts(viewerId),
  ],
});
const TAGGED_PAGE = 24;

export async function taggedContent(db, accountId, viewerId, cursor) {
  if (!(await canViewAccount(db, accountId, viewerId))) throw forbidden();
  const rows = await db.post.findMany({
    where: {
      AND: [
        taggedPosts(accountId, viewerId),
        afterCursor(cursor, "id", "publishedAt"),
      ],
    },
    orderBy: [{ publishedAt: "desc" }, { id: "desc" }],
    take: TAGGED_PAGE + 1,
    include: postInclude,
  });
  const page = rows.slice(0, TAGGED_PAGE);
  return {
    posts: await withExtras(db, viewerId, page.map(toPostDto)),
    nextCursor:
      rows.length > TAGGED_PAGE
        ? toCursor(page.at(-1), page.at(-1).id, "publishedAt")
        : null,
  };
}

export function createProfileService(db) {
  // where: { id } ё { username }
  async function read(where, viewerId) {
    const row = await db.account.findUnique({
      where,
      include: {
        profile: true,
        business: true,
        followers: {
          where: { followerId: viewerId },
          select: { status: true },
        },
        following: {
          where: { followingId: viewerId, status: "ACCEPTED" },
          select: { id: true },
        },
        restrictions: {
          where: { targetId: viewerId, blocked: true },
          select: { ownerId: true },
        },
        restrictedBy: { where: { ownerId: viewerId } },
        favoriteOf: { where: { ownerId: viewerId }, select: { ownerId: true } },
      },
    });
    // Ҳисобе, ки бинандаро бастааст, аз номавҷуд фарқ надорад.
    // Ҳисоби хомӯш ё дар интизори ҳазф низ (R-125).
    const isOwner = row?.id === viewerId;
    if (!row || row.restrictions.length || (!isOwner && !isVisible(row)))
      throw notFound();
    const followStatus = row.followers[0]?.status ?? null;
    const restriction = toRestriction(row.restrictedBy[0]);
    const profile = {
      id: row.id,
      username: row.username,
      accountType: row.accountType,
      visibility: row.visibility,
      displayName: row.profile?.displayName ?? null,
      avatarMediaId: row.profile?.avatarMediaId ?? null,
      isOwner,
      followStatus,
      followsMe: row.following.length > 0,
      favorite: row.favoriteOf.length > 0,
      restriction,
    };
    // Ҳисоби бастаи худро танҳо барои Unblock мебинем.
    if (restriction.blocked)
      return {
        ...profile,
        ring: null,
        liveId: null,
        note: null,
        bio: null,
        links: [],
        business: null,
        canView: false,
        counts: null,
      };
    const canView = canReadPrivateMedia({
      ownerId: row.id,
      viewerId,
      visibility: row.visibility,
      acceptedFollower: followStatus === "ACCEPTED",
    });
    // Пост ва Reel якҷоя, ҳар кадом як бор (R-122).
    const published = {
      ...remixOpen(viewerId),
      authorId: row.id,
      state: "PUBLISHED",
    };
    const [
      tagged,
      rings,
      note,
      reposted,
      posts,
      followers,
      following,
      requests,
      [live],
    ] = await Promise.all([
      canView &&
        db.post.count({ where: taggedPosts(row.id, viewerId), take: 1 }),
      readRings(db, viewerId, [row.id]),
      readNote(db, row.id, viewerId),
      canView && hasReposts(db, row.id, viewerId),
      db.post.count({ where: published }),
      db.follow.count({
        where: {
          followingId: row.id,
          status: "ACCEPTED",
          follower: visibleAccount,
        },
      }),
      db.follow.count({
        where: {
          followerId: row.id,
          status: "ACCEPTED",
          following: visibleAccount,
        },
      }),
      isOwner
        ? db.follow.count({
            where: {
              followingId: row.id,
              status: "PENDING",
              follower: visibleAccount,
            },
          })
        : 0,
      activeLives(db, viewerId, { id: row.id }),
    ]);
    return {
      ...profile,
      ring: rings(row.id),
      liveId: live?.id ?? null,
      note,
      // Дар телефон бахши холӣ намебарояд (R-122). Қайди одамон дар пост ҳанӯз дар база нест.
      hasReposts: reposted,
      hasTagged: tagged > 0,
      verified: Boolean(row.verifiedAt),
      bio: row.profile?.bio ?? null,
      // Дар профили пӯшида танҳо акс, ном, тавсиф ва шумораҳо намоёнанд (R-016).
      links: canView ? (row.profile?.links ?? []) : [],
      business: publicBusiness(row),
      canView,
      counts: { posts, followers, following },
      ...(isOwner
        ? { requestCount: requests, language: row.profile?.language }
        : {}),
    };
  }
  return {
    get: (id, viewerId) => read({ id }, viewerId),
    getByUsername: (username, viewerId) =>
      read({ username: username.toLowerCase() }, viewerId),
    async update(accountId, viewerId, input) {
      if (accountId !== viewerId) throw forbidden();
      const data = {};
      if (input.displayName !== undefined)
        data.displayName = readText(
          input.displayName,
          "displayName",
          64,
          CONTROL,
        );
      if (input.bio !== undefined)
        data.bio = readText(input.bio, "bio", 150, CONTROL_EXCEPT_NEWLINE);
      if (input.links !== undefined) data.links = readLinks(input.links);
      if (input.avatarMediaId !== undefined)
        data.avatarMediaId = await readAvatar(
          db,
          input.avatarMediaId,
          accountId,
        );
      if (input.language !== undefined) {
        if (!LANGUAGES.has(input.language)) throw invalid("language");
        data.language = input.language;
      }
      await db.profile.update({ where: { accountId }, data });
      return read({ id: accountId }, viewerId);
    },
  };
}
