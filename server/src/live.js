import { Server } from "socket.io";
import { liveSessions, sessionId } from "./services/sessions.js";

const CHECK = 60 * 1000;
// /api/live барои прямой эфир (015) нигоҳ дошта шудааст.
const PATH = "/api/socket";

// Канали зинда (Socket.IO). Пайваст ба сессия тааллуқ дорад ва бо он баста мешавад.
// Вазифаи 009 паёмҳоро аз ҳамин ҷо мефиристад: корбар дар socket.data.accountId аст.
export function createLive({
  db,
  authenticate,
  origins,
  now,
  logger,
  checkMs = CHECK,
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
      Object.assign(socket.data, session);
      next();
    } catch (error) {
      logger.error("live.connect_failed", { message: error.message });
      next(new Error("INTERNAL_ERROR"));
    }
  });
  // Агар сессия ҳангоми пайвастшавӣ баста шуда бошад, санҷиши дубора онро меёбад.
  io.on("connection", (socket) => check([socket]));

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
      io.disconnectSockets(true);
    },
  };
}
