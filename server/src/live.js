import { Server } from "socket.io";
import { isAdmin } from "./middleware/admin.js";
import { liveSessions, sessionId } from "./services/sessions.js";
import { GRACE } from "./services/presence.js";

const CHECK = 60 * 1000;
// /api/live барои прямой эфир (015) нигоҳ дошта шудааст.
const PATH = "/api/socket";

// Канали зинда (Socket.IO). Пайваст ба сессия тааллуқ дорад ва бо он баста мешавад.
// Ҳар корбар хонаи худро дорад, пас ҳодисаро танҳо соҳибаш мегирад (009, D7). Паём бо HTTP меояд, ин ҷо танҳо хабар аст.
export function createLive({
  db,
  authenticate,
  origins,
  now,
  logger,
  checkMs = CHECK,
  graceMs = GRACE,
}) {
  const io = new Server({
    path: PATH,
    transports: ["websocket"],
    serveClient: false,
    // Браузер ҳамеша Origin мефиристад. Сомонаи бегона набояд бо cookie-и корбар пайваст шавад.
    allowRequest: ({ headers: { origin } }, done) =>
      done(null, origin === undefined || origins.includes(origin)),
  });

  io.use(async (socket, next) => {
    try {
      const session = await authenticate(socket.request.headers, { db, now });
      if (!session) return next(new Error("UNAUTHENTICATED"));
      // Чат, занг ва эфир барои admin нест (043-AC17).
      if (await isAdmin(db, session.accountId))
        return next(new Error("FORBIDDEN"));
      Object.assign(socket.data, session);
      next();
    } catch (error) {
      logger.error("live.connect_failed", { message: error.message });
      next(new Error("INTERNAL_ERROR"));
    }
  });
  // Агар сессия ҳангоми пайвастшавӣ баста шуда бошад, санҷиши дубора онро меёбад.
  io.on("connection", (socket) => {
    check([socket]);
    enter(socket).catch((error) =>
      logger.error("live.enter_failed", { errorName: error.name }),
    );
  });

  const room = (accountId) => `account:${accountId}`;
  const isOnline = (accountId) =>
    Boolean(io.sockets.adapter.rooms.get(room(accountId))?.size);
  const leaving = new Set();
  let events;
  let calls;
  let rooms;

  // Касоне, ки ҳоло чати ин ҳисобро дар экран доранд, ҳолати навро мегиранд.
  function tellPresence(accountId) {
    for (const socket of io.sockets.sockets.values())
      if (
        socket.data.watching &&
        [socket.data.watching.otherId, socket.data.accountId].includes(
          accountId,
        )
      )
        events?.presence(
          socket.data.watching.id,
          socket.data.accountId,
          socket,
        );
  }
  const touch = (accountId) =>
    db.account
      .updateMany({ where: { id: accountId }, data: { lastActiveAt: now() } })
      .catch((error) =>
        logger.error("live.activity_failed", { errorName: error.name }),
      );

  async function enter(socket) {
    const { accountId } = socket.data;
    const first = !isOnline(accountId);
    socket.join(room(accountId));
    let typedAt = 0;
    socket.on("typing", (input) => {
      if (typeof input?.conversationId !== "string") return;
      if (Date.now() - typedAt < 1000) return;
      typedAt = Date.now();
      events?.typing(input.conversationId, accountId);
    });
    // Чате, ки ҳоло дар экран аст; бе ID — ҳеҷ кадом.
    socket.on("watch", async (input) => {
      const id = input?.conversationId;
      const turn = (socket.data.watchTurn = (socket.data.watchTurn ?? 0) + 1);
      socket.data.watching = null;
      if (typeof id !== "string") return;
      try {
        const people = await db.conversationParticipant.findMany({
          where: { conversationId: id },
          select: {
            accountId: true,
            leftSeq: true,
            conversation: { select: { isGroup: true } },
          },
        });
        const mine = people.find((row) => row.accountId === accountId);
        // Дар байн чати дигар кушода шуд. Касе, ки аз гурӯҳ рафт, онро намебинад.
        if (!mine || mine.leftSeq !== null) return;
        if (socket.data.watchTurn !== turn) return;
        const other = people.find((row) => row.accountId !== accountId);
        // Дар гурӯҳ Active Status нест, танҳо «чат дар экран аст».
        socket.data.watching = {
          id,
          otherId: mine.conversation.isGroup ? null : other?.accountId,
        };
        events?.presence(id, accountId, socket);
      } catch (error) {
        logger.error("live.watch_failed", { errorName: error.name });
      }
    });
    calls?.attach(socket);
    rooms?.attach(socket);
    socket.on("disconnect", async () => {
      calls?.dropped(socket);
      rooms?.dropped(socket);
      if (isOnline(accountId)) return;
      await touch(accountId);
      const timer = setTimeout(() => {
        leaving.delete(timer);
        if (!isOnline(accountId)) tellPresence(accountId);
      }, graceMs + 50);
      timer.unref();
      leaving.add(timer);
    });
    if (first) {
      await touch(accountId);
      tellPresence(accountId);
    }
    calls?.connected(socket);
    await events?.connected(accountId);
  }

  // Сессияи мӯҳлаташ гузашта ё аз база нестшуда.
  async function check(sockets = [...io.sockets.sockets.values()]) {
    if (!sockets.length) return;
    try {
      const alive = await liveSessions(
        db,
        sockets.map((socket) => socket.data.sessionId),
        now(),
      );
      for (const socket of sockets)
        if (!alive.has(socket.data.sessionId)) socket.disconnect(true);
    } catch (error) {
      logger.error("live.check_failed", { message: error.message });
    }
  }
  const timer = setInterval(check, checkMs);
  timer.unref();

  return {
    io,
    isOnline,
    tellPresence,
    isWatching: (accountId, conversationId) =>
      [...io.sockets.sockets.values()].some(
        ({ data }) =>
          data.accountId === accountId && data.watching?.id === conversationId,
      ),
    useEvents(value) {
      events = value;
    },
    // Зангҳо (R-112) ҳамин пайвастро истифода мебаранд.
    useCalls(value) {
      calls = value;
    },
    // Эфирҳо (015) низ.
    useRooms(value) {
      rooms = value;
    },
    // ack: оё ақаллан як браузери ин ҳисоб паёмро гирифт.
    async emit(accountId, event, payload, { ack = false } = {}) {
      const target = io.to(room(accountId));
      if (!ack) return target.emit(event, payload);
      return new Promise((resolve) => {
        target
          .timeout(5000)
          .emit(event, payload, (error, answers) =>
            resolve(Boolean(answers?.length)),
          );
      });
    },
    attach: (server) => io.attach(server),
    closeSession(token) {
      if (token) this.closeSessions([sessionId(token)]);
    },
    closeSessions(ids) {
      const closed = new Set(ids);
      for (const socket of io.sockets.sockets.values())
        if (closed.has(socket.data.sessionId)) socket.disconnect(true);
    },
    close() {
      clearInterval(timer);
      for (const item of leaving) clearTimeout(item);
      io.disconnectSockets(true);
    },
  };
}
