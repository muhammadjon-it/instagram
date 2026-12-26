import { statfs } from "node:fs/promises";
import { lock } from "../db/lock.js";
import { withTransaction } from "../db/transaction.js";
import { appError, forbidden, invalid } from "../utils/errors.js";
import { visibleAccount } from "./accountState.js";
import { countCloseFriends } from "./closeFriends.js";
import { allowedAccounts, blockedWith, requireLive } from "./liveAccess.js";
import { notify } from "./notify.js";
import { notBlocked } from "./relations.js";
import { toPerson } from "./story.js";

export const MAX_MS = 4 * 60 * 60_000; // 015-AC7
export const MAX_GUESTS = 3;
export const RECORDING_DAYS = 30;
const MIN_FREE = 5 * 1024 ** 3; // аз ин кам бошад, эфир бе сабт меравад
const MAX_TITLE = 60;

const personSelect = {
  id: true,
  username: true,
  profile: { select: { displayName: true, avatarMediaId: true } },
};
export const commentInclude = { author: { select: personSelect } };
export const toComment = (row) => ({
  id: row.id,
  kind: row.kind,
  author: toPerson(row.author),
  body: row.body,
  createdAt: row.createdAt,
});

const canRecord = async (root) => {
  try {
    const { bavail, bsize } = await statfs(root);
    return bavail * bsize > MIN_FREE;
  } catch {
    return false; // папка ҳанӯз нест ё диск дастнорас
  }
};

export function createLiveService(db, { config, now = () => new Date() }) {
  const { minFollowers, maxViewers } = config;

  async function limits(accountId) {
    const [account, followers, closeFriends, active, recording] =
      await Promise.all([
        db.account.findUniqueOrThrow({
          where: { id: accountId },
          select: { visibility: true },
        }),
        db.follow.count({
          where: {
            followingId: accountId,
            status: "ACCEPTED",
            follower: visibleAccount,
          },
        }),
        countCloseFriends(db, accountId),
        db.live.findFirst({
          where: { ownerId: accountId, status: "LIVE" },
          select: { id: true },
        }),
        canRecord(config.mediaRoot),
      ]);
    const reason =
      account.visibility !== "PUBLIC"
        ? "PRIVATE"
        : followers < minFollowers
          ? "FOLLOWERS"
          : null;
    return {
      allowed: !reason,
      reason,
      followers,
      needed: minFollowers,
      closeFriends,
      activeId: active?.id ?? null,
      recording,
      maxMs: MAX_MS,
    };
  }

  // Ҳолати эфир барои як бинанда. Чизе, ки ба ӯ нишон додан мумкин нест, дар ин ҷо мемонад.
  async function describe(id, viewerId) {
    const live = await requireLive(db, id, viewerId, {
      include: {
        owner: { select: personSelect },
        guests: {
          orderBy: { updatedAt: "asc" },
          include: { account: { select: personSelect } },
        },
        recording: { select: { parts: true, state: true } },
      },
    });
    const isHost = live.ownerId === viewerId;
    const shown = await db.liveComment.findMany({
      where: {
        id: {
          in: [live.pinnedCommentId, live.shownQuestionId].filter(Boolean),
        },
        author: notBlocked(viewerId),
      },
      include: commentInclude,
    });
    const pick = (one) => {
      const row = shown.find((item) => item.id === one);
      return row ? toComment(row) : null;
    };
    const joined = live.guests.filter(({ status }) => status === "JOINED");
    const blocked = await blockedWith(
      db,
      viewerId,
      joined.map((row) => row.accountId),
    );
    const mine = live.guests.find((row) => row.accountId === viewerId);
    const ended = live.status === "ENDED";
    return {
      id: live.id,
      title: live.title,
      audience: live.audience,
      host: toPerson(live.owner),
      isHost,
      ended,
      startedAt: live.startedAt,
      maxMs: MAX_MS,
      hostLost: Boolean(live.hostLostAt) && !ended,
      commentsOff: live.commentsOff,
      pinned: pick(live.pinnedCommentId),
      question: pick(live.shownQuestionId),
      guests: (isHost ? live.guests : joined).map((row) => ({
        ...toPerson(row.account),
        status: row.status,
        blocked: blocked.has(row.accountId),
      })),
      myGuest: mine?.status ?? null,
      ...(isHost && {
        recordedParts: live.recording ? live.recording.parts : null,
      }),
      ...(isHost && ended && { stats: await stats(live) }),
    };
  }

  const stats = async (live) => ({
    durationMs: Math.max(0, live.endedAt - live.startedAt),
    viewers: await db.liveViewer.count({ where: { liveId: live.id } }),
    hearts: live.hearts,
  });

  // Меҳмон бо меҳмони дигар Block дорад (015-AC21). Block бо пахшкунандаро allowedAccounts месанҷад.
  async function refuseBlocked(tx, accountId, joined) {
    const ids = joined
      .map((row) => row.accountId)
      .filter((one) => one !== accountId);
    if ((await blockedWith(tx, accountId, ids)).size)
      throw appError(409, "LIVE_GUEST_UNAVAILABLE");
  }
  const saveGuest = (tx, liveId, accountId, status) =>
    tx.liveGuest.upsert({
      where: { liveId_accountId: { liveId, accountId } },
      create: { liveId, accountId, status, updatedAt: now() },
      update: { status, updatedAt: now() },
    });

  return {
    limits,
    describe,
    maxViewers,

    async start(accountId, { title, audience = "ALL" }) {
      if (!["ALL", "CLOSE_FRIENDS"].includes(audience))
        throw invalid("audience");
      if (title !== undefined && title !== null && typeof title !== "string")
        throw invalid("title");
      const text = title?.normalize("NFC").replace(/\s+/g, " ").trim() || null;
      if (text && (!text.isWellFormed() || text.includes("\0")))
        throw invalid("title");
      if (text && [...text].length > MAX_TITLE)
        throw invalid("title", "TOO_LONG");
      const can = await limits(accountId);
      if (can.reason === "PRIVATE") throw appError(403, "PUBLIC_REQUIRED");
      if (can.reason) throw appError(403, "LIVE_FOLLOWERS");
      if (audience === "CLOSE_FRIENDS" && !can.closeFriends)
        throw appError(409, "CLOSE_FRIENDS_EMPTY");
      return withTransaction(db, async (tx) => {
        await lock(tx, `live-owner:${accountId}`);
        if (
          await tx.live.count({
            where: { ownerId: accountId, status: "LIVE" },
          })
        )
          throw appError(409, "LIVE_ACTIVE");
        // То пайвастшавии пахшкунанда вақти интизорӣ меравад: равзанаи дар оғоз басташуда эфир намемонад.
        const live = await tx.live.create({
          data: {
            ownerId: accountId,
            title: text,
            audience,
            startedAt: now(),
            hostLostAt: now(),
            ...(can.recording && { recording: { create: {} } }),
          },
        });
        const people = await tx.account.findMany({
          where: {
            AND: [
              notBlocked(accountId),
              audience === "ALL"
                ? {
                    following: {
                      some: { followingId: accountId, status: "ACCEPTED" },
                    },
                  }
                : { closeFriendOf: { some: { ownerId: accountId } } },
            ],
          },
          select: { id: true },
        });
        const recipients = people.map((row) => row.id);
        if (recipients.length)
          await notify(tx, recipients, {
            kind: "LIVE_STARTED",
            actorId: accountId,
            liveId: live.id,
          });
        return { id: live.id };
      });
    },

    // Як бор анҷом меёбад, ҳатто агар ду сабаб якбора оянд.
    async finish(id, reason) {
      const at = now();
      const { count } = await db.live.updateMany({
        where: { id, status: "LIVE" },
        data: {
          status: "ENDED",
          endedAt: at,
          endReason: reason,
          hostLostAt: null,
          shownQuestionId: null,
        },
      });
      if (!count) return false;
      await db.liveGuest.updateMany({
        where: {
          liveId: id,
          status: { in: ["JOINED", "INVITED", "REQUESTED"] },
        },
        data: { status: "LEFT", updatedAt: at },
      });
      await db.liveRecording.updateMany({
        where: { liveId: id },
        data: {
          expiresAt: new Date(at.getTime() + RECORDING_DAYS * 24 * 3600_000),
          ...(!["HOST", "TIME"].includes(reason) && { incomplete: true }),
        },
      });
      return true;
    },

    async requireHost(id, accountId, { active = true } = {}) {
      const live = await db.live.findFirst({
        where: { id, ownerId: accountId },
      });
      if (!live) throw forbidden();
      if (active && live.status !== "LIVE") throw appError(409, "LIVE_ENDED");
      return live;
    },

    async change(id, accountId, input) {
      await this.requireHost(id, accountId);
      const data = {};
      if (input.commentsOff !== undefined) {
        if (typeof input.commentsOff !== "boolean")
          throw invalid("commentsOff");
        data.commentsOff = input.commentsOff;
      }
      for (const [field, kind] of [
        ["pinnedCommentId", "COMMENT"],
        ["shownQuestionId", "QUESTION"],
      ]) {
        const value = input[field];
        if (value === undefined) continue;
        if (value !== null) {
          if (typeof value !== "string") throw invalid(field);
          const { count } = await db.liveComment.updateMany({
            where: { id: value, liveId: id, kind, hidden: false },
            data: kind === "QUESTION" ? { answeredAt: now() } : { kind },
          });
          if (!count) throw invalid(field);
        }
        data[field] = value;
      }
      if (!Object.keys(data).length) throw invalid("live");
      await db.live.update({ where: { id }, data });
    },

    async viewers(ids) {
      const rows = await db.account.findMany({
        where: { id: { in: ids } },
        select: personSelect,
        orderBy: { username: "asc" },
      });
      return rows.map(toPerson);
    },

    async remove(id, accountId, viewerId) {
      const live = await this.requireHost(id, accountId);
      if (viewerId === live.ownerId) throw invalid("accountId");
      const found = await db.account.count({ where: { id: viewerId } });
      if (!found) throw forbidden();
      const at = now();
      await db.liveViewer.upsert({
        where: { liveId_accountId: { liveId: id, accountId: viewerId } },
        create: { liveId: id, accountId: viewerId, removedAt: at },
        update: { removedAt: at },
      });
      await db.liveGuest.updateMany({
        where: { liveId: id, accountId: viewerId },
        data: { status: "REMOVED", updatedAt: at },
      });
    },

    // Даъвати пахшкунанда (accountId) ё дархости худи тамошобин (015-AC19).
    async addGuest(id, actorId, accountId = actorId) {
      if (typeof accountId !== "string") throw invalid("accountId");
      const live = await requireLive(db, id, actorId);
      if (live.status !== "LIVE") throw appError(409, "LIVE_ENDED");
      const isHost = live.ownerId === actorId;
      if (isHost === (accountId === actorId)) throw forbidden();
      if (!(await allowedAccounts(db, live, [accountId])).has(accountId))
        throw forbidden();
      return withTransaction(db, async (tx) => {
        await lock(tx, `live:${id}`);
        const guests = await tx.liveGuest.findMany({ where: { liveId: id } });
        const joined = guests.filter((row) => row.status === "JOINED");
        await refuseBlocked(tx, accountId, joined);
        const before = guests.find((row) => row.accountId === accountId);
        if (before?.status === "JOINED") return { status: "JOINED" };
        if (joined.length >= MAX_GUESTS)
          throw appError(409, "LIVE_GUESTS_FULL");
        // Ҳарду тараф мехоҳанд: дархост ҳаст ва пахшкунанда даъват мекунад, ё баръакс.
        const both = before?.status === (isHost ? "REQUESTED" : "INVITED");
        const status = both ? "JOINED" : isHost ? "INVITED" : "REQUESTED";
        await saveGuest(tx, id, accountId, status);
        if (status === "INVITED")
          await notify(tx, accountId, {
            kind: "LIVE_INVITE",
            actorId,
            liveId: id,
          });
        return { status };
      });
    },

    async setGuest(id, actorId, accountId, status) {
      const live = await requireLive(db, id, actorId);
      if (live.status !== "LIVE") throw appError(409, "LIVE_ENDED");
      const isHost = live.ownerId === actorId;
      if (!isHost && actorId !== accountId) throw forbidden();
      // Аз кадом ҳолат ба кадомаш, ва кӣ.
      const moves = isHost
        ? {
            JOINED: ["REQUESTED"],
            DECLINED: ["REQUESTED"],
            REMOVED: ["JOINED", "INVITED"],
          }
        : {
            JOINED: ["INVITED"],
            DECLINED: ["INVITED"],
            LEFT: ["JOINED", "REQUESTED"],
          };
      if (!Object.hasOwn(moves, status ?? "")) throw invalid("status");
      return withTransaction(db, async (tx) => {
        await lock(tx, `live:${id}`);
        const guests = await tx.liveGuest.findMany({ where: { liveId: id } });
        const row = guests.find((one) => one.accountId === accountId);
        if (row?.status === status) return { status };
        if (!moves[status].includes(row?.status))
          throw appError(409, "CONFLICT");
        if (status === "JOINED") {
          const joined = guests.filter((one) => one.status === "JOINED");
          if (joined.length >= MAX_GUESTS)
            throw appError(409, "LIVE_GUESTS_FULL");
          await refuseBlocked(tx, accountId, joined);
        }
        await saveGuest(tx, id, accountId, status);
        return { status };
      });
    },

    isJoined: async (id, accountId) =>
      Boolean(
        await db.liveGuest.count({
          where: { liveId: id, accountId, status: "JOINED" },
        }),
      ),
  };
}
