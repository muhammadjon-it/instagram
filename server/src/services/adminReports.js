import { invalid, notFound } from "../utils/errors.js";
import { readContent, readTarget } from "./adminContent.js";

const PAGE = 30;
const TYPES = ["POST", "REEL", "COMMENT", "MESSAGE"];
const REASONS = ["SPAM", "NUDITY", "HATE", "VIOLENCE", "FALSE_INFO", "OTHER"];
const DAY_MS = 86_400_000;
const ZONE = "Asia/Dushanbe";

// "2026-12-27" дар минтақаи вақти admin.
const dayIn = (timeZone) => {
  const format = new Intl.DateTimeFormat("en-CA", { timeZone });
  return (date) => format.format(date);
};
const countOf = (rows, key) => {
  const result = {};
  for (const row of rows) result[row[key]] = (result[row[key]] ?? 0) + 1;
  return result;
};

export function createAdminReports({ db, now }) {
  const openTargets = () =>
    db.report.groupBy({
      by: ["kind", "targetId"],
      where: { resolvedAt: null },
    });

  // Reel ва пост дар Report як навъанд, пас онҳоро аз рӯйи худи нашр ҷудо мекунем.
  async function typeFilter(type) {
    if (type === undefined) return {};
    if (!TYPES.includes(type)) throw invalid("type");
    if (type === "COMMENT" || type === "MESSAGE") return { kind: type };
    const reported = await db.report.findMany({
      where: { kind: "POST" },
      distinct: ["targetId"],
      select: { targetId: true },
    });
    const reels = await db.post.findMany({
      where: {
        id: { in: reported.map((row) => row.targetId) },
        kind: "REEL",
      },
      select: { id: true },
    });
    const ids = reels.map(({ id }) => id);
    return {
      kind: "POST",
      targetId: type === "REEL" ? { in: ids } : { notIn: ids },
    };
  }

  return {
    // Шикоятҳои як мавод як сатранд (043-AC3).
    async list({ status = "open", type, reason, page = "0" }) {
      if (!["open", "resolved"].includes(status)) throw invalid("status");
      if (reason !== undefined && !REASONS.includes(reason))
        throw invalid("reason");
      if (!/^\d{1,4}$/.test(page)) throw invalid("page");
      const isOpen = status === "open";
      const where = {
        AND: [
          { resolvedAt: isOpen ? null : { not: null } },
          await typeFilter(type),
          reason ? { reason } : {},
          // Шикояти нав маводро ба рӯйхати «нав» бармегардонад.
          isOpen ? {} : { NOT: { OR: await openTargets() } },
        ],
      };
      // NOT бо OR-и холӣ ҳама чизро мегирад.
      if (!isOpen && !where.AND[3].NOT.OR.length) where.AND.pop();
      const groups = await db.report.groupBy({
        by: ["kind", "targetId"],
        where,
        _count: { _all: true },
        _max: { createdAt: true, resolvedAt: true },
        orderBy: isOpen
          ? [
              { _count: { id: "desc" } },
              { _max: { createdAt: "desc" } },
              { targetId: "asc" },
            ]
          : [{ _max: { resolvedAt: "desc" } }, { targetId: "asc" }],
        skip: Number(page) * PAGE,
        take: PAGE + 1,
      });
      const rows = groups.slice(0, PAGE);
      const [content, reports] = await Promise.all([
        readContent(db, rows),
        db.report.findMany({
          where: {
            targetId: { in: rows.map((row) => row.targetId) },
            resolvedAt: isOpen ? null : { not: null },
          },
          select: { kind: true, targetId: true, reason: true },
        }),
      ]);
      return {
        reports: rows.map(({ kind, targetId, _max }) => {
          const mine = reports.filter(
            (row) => row.kind === kind && row.targetId === targetId,
          );
          const item = content({ kind, targetId });
          return {
            kind,
            targetId,
            type: item?.type ?? kind,
            count: mine.length,
            reasons: countOf(mine, "reason"),
            lastAt: _max.createdAt,
            author: item?.author ?? null,
            text: item?.text?.slice(0, 200) ?? null,
            media: item?.media[0] ?? null,
            hidden: item?.hidden ?? false,
          };
        }),
        nextPage: groups.length > PAGE ? Number(page) + 1 : null,
      };
    },

    async read(params) {
      const { kind, targetId } = readTarget(params);
      const reports = await db.report.findMany({
        where: { kind, targetId },
        select: { reason: true, resolvedAt: true, createdAt: true },
        orderBy: { createdAt: "desc" },
      });
      if (!reports.length) throw notFound();
      const item = (await readContent(db, [{ kind, targetId }]))({
        kind,
        targetId,
      });
      const waiting = reports.filter((row) => !row.resolvedAt);
      const shown = waiting.length ? waiting : reports;
      const history = item?.author
        ? await db.adminAction.findMany({
            where: { accountId: item.author.id },
            orderBy: [{ createdAt: "desc" }, { id: "desc" }],
            take: 10,
            select: {
              id: true,
              kind: true,
              targetKind: true,
              reason: true,
              adminName: true,
              createdAt: true,
            },
          })
        : [];
      // Номи шикояткунанда ба экран намеояд (043-AC5).
      return {
        kind,
        targetId,
        type: item?.type ?? kind,
        content: item,
        open: waiting.length > 0,
        count: shown.length,
        reasons: countOf(shown, "reason"),
        lastAt: shown[0].createdAt,
        history,
      };
    },

    async stats(adminId) {
      const time = now();
      const profile = await db.profile.findUnique({
        where: { accountId: adminId },
        select: { timeZone: true },
      });
      const day = dayIn(profile?.timeZone ?? ZONE);
      const today = day(time);
      const since = (days) => ({
        createdAt: { gte: new Date(time.getTime() - days * DAY_MS) },
      });
      const [open, recent, actions, users, banned, posts, comments] =
        await Promise.all([
          openTargets(),
          db.report.findMany({ where: since(8), select: { createdAt: true } }),
          db.adminAction.findMany({
            where: since(2),
            select: { createdAt: true },
          }),
          db.account.count({ where: { state: { not: "DELETED" } } }),
          db.account.count({ where: { state: "BANNED" } }),
          db.post.count({ where: { state: "HIDDEN" } }),
          db.comment.count({ where: { state: "HIDDEN" } }),
        ]);
      const perDay = countOf(
        recent.map((row) => ({ day: day(row.createdAt) })),
        "day",
      );
      return {
        open: open.length,
        today: actions.filter((row) => day(row.createdAt) === today).length,
        users,
        banned,
        hidden: posts + comments,
        days: Array.from({ length: 7 }, (_, i) => {
          const date = day(new Date(time.getTime() - (6 - i) * DAY_MS));
          return { date, count: perDay[date] ?? 0 };
        }),
      };
    },
  };
}
