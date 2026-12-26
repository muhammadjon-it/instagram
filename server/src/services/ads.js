import { withTransaction } from "../db/transaction.js";
import { appError, forbidden, invalid } from "../utils/errors.js";
import { visibleAccount } from "./accountState.js";
import { requireBusiness } from "./business.js";
import { lockOwn } from "./post.js";
import { withExtras } from "./postExtras.js";
import { postInclude, toPostDto } from "./publication.js";
import { suggested } from "./recommend.js";
import { readTopics } from "./topics.js";

// Таблиғи намоишӣ: хол пул нест, ҳеҷ ҷо пардохт нест (R-230 – R-233).
export const MONTHLY = 1000;
const GOALS = ["PROFILE", "CONTACT", "VIEWS"];
const STATES = ["ACTIVE", "PAUSED", "ENDED"];
const MIN_BUDGET = 10;
const MAX_DAYS = 30;
const PER_DAY = 3;
const PAGE = 3;
const DAY_MS = 24 * 60 * 60_000;

const monthOf = (date) => date.toISOString().slice(0, 7);
const adultBefore = (now) =>
  new Date(
    Date.UTC(now.getUTCFullYear() - 18, now.getUTCMonth(), now.getUTCDate()),
  );
const lockAccount = (tx, id) =>
  tx.$queryRaw`SELECT "id" FROM "Account" WHERE "id" = ${id} FOR NO KEY UPDATE`;

// Дар ҳар моҳ 1000 хол, бо id-и доимӣ: ду дархости ҳамзамон онро ду бор намедиҳад.
// Холи моҳи гузашта ба ҳисоб намеравад.
async function readBalance(tx, accountId, now) {
  const month = monthOf(now);
  await tx.pointEntry.createMany({
    data: [
      {
        id: `${accountId}_${month}`,
        accountId,
        month,
        kind: "GRANT",
        amount: MONTHLY,
        createdAt: now,
      },
    ],
    skipDuplicates: true,
  });
  const { _sum } = await tx.pointEntry.aggregate({
    where: { accountId, month },
    _sum: { amount: true },
  });
  return _sum.amount;
}

// Қатъ: холи сарфнашуда ба ҳамон моҳе бармегардад, ки аз он гирифта шуда буд.
async function finish(tx, id, now) {
  const { count } = await tx.ad.updateMany({
    where: { id, state: { not: "ENDED" } },
    data: { state: "ENDED", endedAt: now },
  });
  if (!count) return;
  const ad = await tx.ad.findUniqueOrThrow({ where: { id } });
  if (ad.budget > ad.spent)
    await tx.pointEntry.create({
      data: {
        accountId: ad.accountId,
        month: ad.month,
        kind: "REFUND",
        amount: ad.budget - ad.spent,
        adId: id,
        createdAt: now,
      },
    });
}

// Муҳлат тамом шуд, мавод ҳазф ё бойгонӣ шуд, ё ҳисоб ба Personal гузашт (R-233).
export async function endAds(db, now = new Date()) {
  const due = await db.ad.findMany({
    where: {
      state: { not: "ENDED" },
      OR: [
        { endsAt: { lte: now } },
        { postId: null },
        { post: { state: { not: "PUBLISHED" } } },
        { account: { accountType: { not: "BUSINESS" } } },
      ],
    },
    select: { id: true },
    take: 100,
  });
  for (const { id } of due)
    await withTransaction(db, (tx) => finish(tx, id, now));
}

export function createAdService(db, { now = () => new Date() } = {}) {
  const isAdult = async (client, id) =>
    Boolean(
      await client.account.count({
        where: { id, birthDate: { lte: adultBefore(now()) } },
      }),
    );
  // Ба кӣ намоён аст: на худам, на Block, на муаллифи пинҳонкардашуда, танҳо маводи дастрас.
  const openTo = (viewerId) => ({
    state: "ACTIVE",
    endsAt: { gt: now() },
    accountId: { not: viewerId },
    account: { accountType: "BUSINESS" },
    post: { is: suggested(viewerId) },
  });
  const cabinet = async (tx, accountId) => {
    const balance = await readBalance(tx, accountId, now());
    const [ads, history, audience] = await Promise.all([
      tx.ad.findMany({
        where: { accountId },
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        take: 50,
        include: { post: { include: postInclude } },
      }),
      tx.pointEntry.findMany({
        where: { accountId },
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        take: 30,
        select: { id: true, kind: true, amount: true, createdAt: true },
      }),
      tx.account.count({
        where: {
          AND: [
            visibleAccount,
            {
              id: { not: accountId },
              birthDate: { lte: adultBefore(now()) },
            },
          ],
        },
      }),
    ]);
    return {
      balance,
      audience,
      history,
      ads: ads.map((ad) => ({
        id: ad.id,
        goal: ad.goal,
        topics: ad.topics,
        budget: ad.budget,
        spent: ad.spent,
        state: ad.state,
        endsAt: ad.endsAt,
        createdAt: ad.createdAt,
        media: ad.post ? toPostDto(ad.post).media.slice(0, 1) : [],
      })),
    };
  };
  return {
    async mine(accountId) {
      return withTransaction(db, async (tx) => {
        await requireBusiness(tx, accountId);
        return cabinet(tx, accountId);
      });
    },
    async create(accountId, input) {
      const { goal, days, budget } = input;
      if (!GOALS.includes(goal)) throw invalid("goal");
      if (!Number.isInteger(days) || days < 1 || days > MAX_DAYS)
        throw invalid("days");
      if (!Number.isInteger(budget) || budget < MIN_BUDGET || budget > MONTHLY)
        throw invalid("budget");
      const topics = readTopics(input.topics ?? []);
      const postId = String(input.postId);
      return withTransaction(db, async (tx) => {
        await lockAccount(tx, accountId);
        await requireBusiness(tx, accountId);
        const { state } = await lockOwn(tx, accountId, postId);
        if (state !== "PUBLISHED") throw appError(409, "MEDIA_NOT_READY");
        if (await tx.ad.count({ where: { postId, state: { not: "ENDED" } } }))
          throw appError(409, "AD_EXISTS");
        const at = now();
        if ((await readBalance(tx, accountId, at)) < budget)
          throw appError(409, "NOT_ENOUGH_POINTS");
        const month = monthOf(at);
        const { id } = await tx.ad.create({
          data: {
            accountId,
            postId,
            goal,
            topics,
            budget,
            month,
            createdAt: at,
            endsAt: new Date(at.getTime() + days * DAY_MS),
          },
        });
        await tx.pointEntry.create({
          data: {
            accountId,
            month,
            kind: "BUDGET",
            amount: -budget,
            adId: id,
            createdAt: at,
          },
        });
        return cabinet(tx, accountId);
      });
    },
    // Таваққуф, давом ё қатъ.
    async change(accountId, id, { state }) {
      if (!STATES.includes(state)) throw invalid("state");
      return withTransaction(db, async (tx) => {
        await lockAccount(tx, accountId);
        const ad = await tx.ad.findFirst({ where: { id, accountId } });
        if (!ad) throw forbidden();
        if (ad.state === "ENDED") throw appError(409, "AD_ENDED");
        if (state === "ENDED") await finish(tx, id, now());
        else
          await tx.ad.updateMany({
            where: { id, state: { not: "ENDED" } },
            data: { state },
          });
        return cabinet(tx, accountId);
      });
    },
    // Таблиғҳо барои як саҳифаи лента: аввал мавзӯи дӯстдошта, баъд камтар дидашуда (R-232).
    async next(viewerId) {
      if (!(await isAdult(db, viewerId))) return { ads: [] };
      const rows = await db.ad.findMany({
        where: openTo(viewerId),
        orderBy: { createdAt: "desc" },
        take: 100,
        select: {
          id: true,
          postId: true,
          goal: true,
          topics: true,
          views: {
            where: {
              viewerId,
              createdAt: { gt: new Date(now().getTime() - DAY_MS) },
            },
            select: { id: true },
          },
        },
      });
      const ready = rows.filter((row) => row.views.length < PER_DAY);
      if (!ready.length) return { ads: [] };
      const likes = await db.like.findMany({
        where: { accountId: viewerId },
        orderBy: { createdAt: "desc" },
        take: 100,
        select: { post: { select: { topics: { select: { topic: true } } } } },
      });
      const liked = new Set(
        likes.flatMap(({ post }) => post.topics.map(({ topic }) => topic)),
      );
      const match = (row) => row.topics.filter((one) => liked.has(one)).length;
      const chosen = ready
        .toSorted(
          (a, b) => match(b) - match(a) || a.views.length - b.views.length,
        )
        .slice(0, PAGE);
      const posts = await withExtras(
        db,
        viewerId,
        (
          await db.post.findMany({
            where: { id: { in: chosen.map((row) => row.postId) } },
            include: postInclude,
          })
        ).map(toPostDto),
      );
      return {
        ads: chosen.flatMap(({ id, goal, postId }) => {
          const post = posts.find((one) => one.id === postId);
          return post ? [{ id, goal, post }] : [];
        }),
      };
    },
    // Як намоиш = 1 хол, як нафар то 3 бор дар 24 соат. Қулфи сатр намегузорад, ки хол аз буҷа зиёд сарф шавад.
    async view(viewerId, id) {
      return withTransaction(db, async (tx) => {
        await tx.$queryRaw`SELECT "id" FROM "Ad" WHERE "id" = ${id} FOR UPDATE`;
        const ad = await tx.ad.findFirst({
          where: { AND: [{ id }, openTo(viewerId)] },
        });
        if (!ad || !(await isAdult(tx, viewerId)))
          return { id, counted: false };
        const seen = await tx.adView.count({
          where: {
            adId: id,
            viewerId,
            createdAt: { gt: new Date(now().getTime() - DAY_MS) },
          },
        });
        if (seen >= PER_DAY || ad.spent >= ad.budget)
          return { id, counted: false };
        await tx.adView.create({
          data: { adId: id, viewerId, createdAt: now() },
        });
        await tx.ad.update({
          where: { id },
          data: { spent: { increment: 1 } },
        });
        if (ad.spent + 1 >= ad.budget) await finish(tx, id, now());
        return { id, counted: true };
      });
    },
  };
}
