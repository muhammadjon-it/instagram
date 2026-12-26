import { Prisma } from "@prisma/client";
import { forbidden, invalid } from "../utils/errors.js";
import { requireBusiness } from "./business.js";
import { afterCursor, toCursor } from "./cursor.js";
import { postInclude, toPostDto } from "./publication.js";
import { countedComments, notBlocked } from "./relations.js";
import { isTimeZone } from "./settings.js";

const DAYS = { day: 1, week: 7, month: 30 };
const PAGE = 24;
const STATES = ["PUBLISHED", "ARCHIVED"];

// Омор ҳар дафъа аз худи сабтҳо ҳисоб мешавад: амали бекоршуда ва маводи ҳазфшуда худ аз худ мераванд (ADR-0039).
export function createInsightsService(db, { now = () => new Date() } = {}) {
  // Нимашаби аввали давра дар минтақаи соҳиб. Сутунҳо UTC-и бе минтақа доранд.
  async function startOf(accountId, period, timeZone) {
    if (!Object.hasOwn(DAYS, period)) throw invalid("period");
    if (timeZone !== undefined && !isTimeZone(timeZone))
      throw invalid("timeZone");
    const profile = await db.profile.findUnique({ where: { accountId } });
    const zone = profile?.timeZone ?? timeZone ?? "UTC";
    const [{ start }] = await db.$queryRaw`
      SELECT (date_trunc('day', ${now()}::timestamptz AT TIME ZONE ${zone})
        - ${DAYS[period] - 1}::int * interval '1 day') AT TIME ZONE ${zone} AS start`;
    return start;
  }

  // Рақамҳои чанд мавод: Map(id → { views, reach, … }). Лайк, шарҳ ва бознашр ҳамон қоидаи зери постро доранд.
  async function numbers(accountId, posts) {
    if (!posts.length) return new Map();
    const ids = posts.map((post) => post.id);
    const count = (model, where) =>
      db[model].groupBy({
        by: ["postId"],
        where: { postId: { in: ids }, ...where },
        _count: { _all: true },
      });
    const others = { account: notBlocked(accountId) };
    const [views, likes, comments, saves, reposts] = await Promise.all([
      db.$queryRaw`SELECT "postId", count(*)::int AS views, count(DISTINCT "accountId")::int AS reach
        FROM "PostView" WHERE "postId" IN (${Prisma.join(ids)}) AND "accountId" <> ${accountId}
        GROUP BY "postId"`,
      count("like", others),
      count("comment", countedComments(accountId)),
      count("save", others),
      count("repost", others),
    ]);
    const of = (rows, id) =>
      rows.find((row) => row.postId === id)?._count._all ?? 0;
    return new Map(
      posts.map(({ id, shareCount }) => {
        const seen = views.find((row) => row.postId === id);
        const row = {
          views: seen?.views ?? 0,
          reach: seen?.reach ?? 0,
          likes: of(likes, id),
          comments: of(comments, id),
          shares: shareCount,
          saves: of(saves, id),
          reposts: of(reposts, id),
        };
        return [id, { ...row, engagement: engagement(row) }];
      }),
    );
  }

  return {
    async summary(accountId, { period = "week", timeZone }) {
      await requireBusiness(db, accountId);
      const start = await startOf(accountId, period, timeZone);
      const createdAt = { gte: start };
      const post = { authorId: accountId, state: { in: STATES } };
      const others = { account: notBlocked(accountId) };
      const [
        [seen],
        likes,
        comments,
        shares,
        saves,
        profileViews,
        gained,
        lost,
      ] = await Promise.all([
        // Пост, Reel ва Story якҷоя: як ҳисоб дар Reach як бор (R-023).
        db.$queryRaw`
          SELECT count(*)::int AS views, count(DISTINCT v."accountId")::int AS reach FROM (
            SELECT pv."accountId", pv."createdAt" FROM "PostView" pv
              JOIN "Post" p ON p."id" = pv."postId" AND p."authorId" = ${accountId}
                AND p."state" IN ('PUBLISHED', 'ARCHIVED')
            UNION ALL
            SELECT so."accountId", so."createdAt" FROM "StoryOpen" so
              JOIN "Story" s ON s."id" = so."storyId" AND s."authorId" = ${accountId}
          ) v
          WHERE v."accountId" <> ${accountId}
            AND v."createdAt" >= (${start}::timestamptz AT TIME ZONE 'UTC')`,
        db.like.count({ where: { post, createdAt, ...others } }),
        db.comment.count({
          where: { post, createdAt, ...countedComments(accountId) },
        }),
        db.postShare.count({ where: { post, createdAt } }),
        db.save.count({ where: { post, createdAt, ...others } }),
        db.profileView.count({ where: { profileId: accountId, createdAt } }),
        db.followEvent.count({
          where: { followingId: accountId, gained: true, createdAt },
        }),
        db.followEvent.count({
          where: { followingId: accountId, gained: false, createdAt },
        }),
      ]);
      const actions = { likes, comments, shares, saves };
      return {
        period,
        from: start,
        ...seen,
        ...actions,
        engagement: engagement(actions),
        profileViews,
        followers: { gained, lost, net: gained - lost },
      };
    },
    async posts(accountId, cursor) {
      await requireBusiness(db, accountId);
      const rows = await db.post.findMany({
        where: {
          authorId: accountId,
          state: { in: STATES },
          publishedAt: { not: null },
          ...afterCursor(cursor, "id", "publishedAt"),
        },
        orderBy: [{ publishedAt: "desc" }, { id: "desc" }],
        take: PAGE + 1,
        include: postInclude,
      });
      const page = rows.slice(0, PAGE);
      const found = await numbers(accountId, page);
      return {
        items: page.map((row) => ({
          post: toItem(row),
          ...found.get(row.id),
        })),
        nextCursor:
          rows.length > PAGE
            ? toCursor(page.at(-1), page.at(-1).id, "publishedAt")
            : null,
      };
    },
    // Маводи бегона ва номавҷуд ҷавоби якхела мегиранд.
    async post(accountId, id) {
      await requireBusiness(db, accountId);
      const row = await db.post.findFirst({
        where: { id, authorId: accountId, state: { in: STATES } },
        include: postInclude,
      });
      if (!row) throw forbidden();
      const found = (await numbers(accountId, [row])).get(id);
      if (row.kind !== "REEL") return { post: toItem(row), ...found };
      const seen = { postId: id, accountId: { not: accountId } };
      const [watch, completed, follows] = await Promise.all([
        db.postView.aggregate({ where: seen, _sum: { watchedMs: true } }),
        db.postView.count({ where: { ...seen, completed: true } }),
        // Ҳар обуначӣ як бор, ҳатто агар обунаро такрор карда бошад.
        db.followEvent.groupBy({
          by: ["followerId"],
          where: { postId: id, gained: true },
        }),
      ]);
      return {
        post: toItem(row),
        ...found,
        watchedMs: watch._sum.watchedMs ?? 0,
        completedShare: found.views ? completed / found.views : 0,
        follows: follows.length,
      };
    },
  };
}

const engagement = ({ likes, comments, shares, saves }) =>
  likes + comments + shares + saves;

const toItem = (row) => {
  const { id, kind, caption, state, publishedAt, media, aspect } =
    toPostDto(row);
  return { id, kind, caption, state, publishedAt, media, aspect };
};
