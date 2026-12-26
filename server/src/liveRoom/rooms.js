import { AppError } from "../utils/errors.js";
import { createLiveService, MAX_MS } from "../services/live.js";
import {
  allowedAccounts,
  blockedWith,
  requireLive,
} from "../services/liveAccess.js";
import { createLiveCommentService } from "../services/liveComment.js";
import { liveSessions } from "../services/sessions.js";
import { createWorker } from "./worker.js";

const HOST_WAIT = 60_000; // 015-AC28
const GUEST_WAIT = 15_000;
const TICK = 2000; // Block, Private ва Close Friends дар 2 сония таъсир мекунанд (015-AC30)
const HEARTS = 10; // аз як кас дар як сония
const MAX_BITRATE = 2_000_000;

// Ҳуҷраҳои эфир: кӣ ҳоло тамошо мекунад ва видеои кӣ ба кӣ меравад.
// Дар хотираи сервер, мисли зангҳо. Он чи бояд монад (эфир, шарҳ, меҳмон), дар база аст.
export function createLiveRooms({
  db,
  live,
  config,
  recordings,
  now = () => new Date(),
  logger,
}) {
  const service = createLiveService(db, { config, now });
  const comments = createLiveCommentService(db, { now });
  const rooms = new Map(); // эфир → Promise-и ҳуҷра
  const open = new Map(); // эфир → ҳуҷраи тайёр
  const log = (error) =>
    logger.error("live.room_failed", {
      errorName: error.name,
      errorCode: error.code,
    });
  const worker = createWorker({
    ...config,
    logger,
    // Раванди видео афтод: саҳифаҳо аз нав ба ҳамон эфир пайваст мешаванд.
    onDied() {
      for (const room of open.values()) {
        for (const peer of [...room.peers.values()])
          peer.socket.emit("live:restart", { liveId: room.id });
        shut(room);
      }
    },
  });

  function getRoom({ id, ownerId, audience }) {
    if (!rooms.has(id))
      rooms.set(
        id,
        worker.createRouter().then(
          (router) => {
            const room = {
              id,
              ownerId,
              audience,
              router,
              peers: new Map(), // socket.id → иштирокчӣ
              hearts: 0,
            };
            room.timer = setInterval(() => flush(room).catch(log), 1000);
            room.timer.unref();
            open.set(id, room);
            return room;
          },
          (error) => {
            rooms.delete(id);
            throw error;
          },
        ),
      );
    return rooms.get(id);
  }
  function shut(room) {
    clearInterval(room.timer);
    open.delete(room.id);
    rooms.delete(room.id);
    room.peers.clear();
    room.router.close();
  }

  const peersOf = (room, accountId) =>
    [...room.peers.values()].filter((peer) => peer.accountId === accountId);
  const send = (room, event, payload, only = () => true) => {
    for (const peer of room.peers.values())
      if (only(peer.accountId))
        peer.socket.emit(event, { liveId: room.id, ...payload });
  };
  // Пахшкунанда ва меҳмонон тамошобин нестанд, як ҳисоб дар ду браузер як кас аст (015-AC10).
  const viewersOf = (room) => [
    ...new Set(
      [...room.peers.values()]
        .filter((peer) => peer.accountId !== room.ownerId && !peer.onStage)
        .map((peer) => peer.accountId),
    ),
  ];
  function tellCount(room) {
    const count = viewersOf(room).length;
    if (count === room.count) return;
    room.count = count;
    send(room, "live:count", { count });
  }

  async function flush(room) {
    const count = room.hearts;
    if (!count) return;
    room.hearts = 0;
    send(room, "live:hearts", { count });
    await db.live.updateMany({
      where: { id: room.id },
      data: { hearts: { increment: count } },
    });
  }

  function closeProducers(peer) {
    for (const producer of peer.producers.values()) producer.close();
    peer.producers.clear();
  }
  function closePeer(room, peer) {
    if (!room.peers.delete(peer.socket.id)) return;
    peer.socket.data.live = null;
    peer.send?.close();
    peer.receive?.close();
    peer.producers.clear();
  }
  function kick(room, accountId, reason) {
    for (const peer of peersOf(room, accountId)) {
      peer.socket.emit("live:removed", { liveId: room.id, reason });
      closePeer(room, peer);
    }
    tellCount(room);
  }

  // Ҳолати нав барои ҳар кас бо ҳуқуқи худи ӯ хонда мешавад.
  async function changed(id) {
    const room = open.get(id);
    if (!room) return;
    const guests = await db.liveGuest.findMany({
      where: { liveId: id, status: "JOINED" },
      select: { accountId: true },
    });
    const joined = new Set(guests.map((row) => row.accountId));
    for (const peer of room.peers.values()) {
      peer.onStage = joined.has(peer.accountId);
      // Меҳмон рафт ё бароварда шуд: видеои ӯ дарҳол қатъ мешавад.
      if (!peer.onStage && peer.accountId !== room.ownerId)
        closeProducers(peer);
    }
    tellCount(room);
    const accounts = new Set(
      [...room.peers.values()].map((peer) => peer.accountId),
    );
    await Promise.all(
      [...accounts].map(async (accountId) => {
        try {
          const state = await service.describe(id, accountId);
          for (const peer of peersOf(room, accountId))
            peer.socket.emit("live:state", { liveId: id, state });
        } catch (error) {
          if (!(error instanceof AppError)) throw error;
          kick(room, accountId, "UNAVAILABLE");
        }
      }),
    );
  }

  async function finish(id, reason) {
    const room = open.get(id);
    if (room) await flush(room).catch(log);
    if (!(await service.finish(id, reason))) return false;
    if (room) {
      send(room, "live:ended", { reason });
      for (const peer of [...room.peers.values()]) closePeer(room, peer);
      shut(room);
    }
    // Нишонаи LIVE дар навор ва профил нав мешавад. Дар хабар ҳеҷ маълумот нест.
    live.io.emit("live:changed");
    return true;
  }

  const producersFor = (room, own) =>
    [...room.peers.values()]
      .filter((peer) => peer !== own)
      .flatMap((peer) =>
        [...peer.producers].map(([source, producer]) => ({
          id: producer.id,
          accountId: peer.accountId,
          source,
          paused: producer.paused,
        })),
      );

  async function join(socket, { liveId }) {
    if (typeof liveId !== "string") return { error: "INVALID" };
    const { accountId } = socket.data;
    const row = await requireLive(db, liveId, accountId);
    if (row.status !== "LIVE") return { error: "LIVE_ENDED" };
    leave(socket);
    const isHost = row.ownerId === accountId;
    const room = await getRoom(row);
    const onStage = !isHost && (await service.isJoined(liveId, accountId));
    if (socket.disconnected) return { error: "GONE" };
    // Аз ин ҷо то илова ҳеҷ await нест: ду нафар як ҷойи охиринро гирифта наметавонанд.
    const viewers = viewersOf(room);
    if (
      !isHost &&
      !onStage &&
      !viewers.includes(accountId) &&
      viewers.length >= service.maxViewers
    )
      return { error: "LIVE_FULL" };
    // Пахшкунанда саҳифаро дар ҷойи дигар кушод: аввалӣ қатъ мешавад.
    if (isHost) kick(room, accountId, "ELSEWHERE");
    const peer = {
      socket,
      accountId,
      onStage,
      send: null,
      receive: null,
      producers: new Map(),
      hearts: { at: 0, count: 0 },
    };
    room.peers.set(socket.id, peer);
    socket.data.live = { room, peer };
    if (isHost)
      await db.live.updateMany({
        where: { id: liveId, status: "LIVE" },
        data: { hostLostAt: null },
      });
    else
      await db.liveViewer.createMany({
        data: [{ liveId, accountId, joinedAt: now() }],
        skipDuplicates: true,
      });
    tellCount(room);
    if (isHost) {
      changed(liveId).catch(log);
      if (row.hostLostAt) live.io.emit("live:changed");
    }
    return {
      state: await service.describe(liveId, accountId),
      comments: await comments.recent(liveId, accountId),
      count: viewersOf(room).length,
      rtpCapabilities: room.router.rtpCapabilities,
      producers: producersFor(room, peer),
    };
  }

  function leave(socket) {
    const at = socket.data.live;
    if (!at) return;
    const { room, peer } = at;
    if (!room.peers.has(socket.id)) return;
    closePeer(room, peer);
    tellCount(room);
    const { accountId } = peer;
    if (peersOf(room, accountId).length) return;
    if (accountId === room.ownerId)
      hostLost(room, socket.data.sessionId).catch(log);
    else if (peer.onStage)
      setTimeout(
        () => guestLost(room, accountId).catch(log),
        GUEST_WAIT,
      ).unref();
  }
  async function hostLost(room, sessionId) {
    // Аз ҳисоб баромад: интизорӣ нест (015-AC30).
    if (!(await liveSessions(db, [sessionId], now())).has(sessionId))
      return finish(room.id, "LOGOUT");
    if (peersOf(room, room.ownerId).length) return;
    await db.live.updateMany({
      where: { id: room.id, status: "LIVE" },
      data: { hostLostAt: now() },
    });
    await changed(room.id);
  }
  async function guestLost(room, accountId) {
    if (peersOf(room, accountId).length) return;
    const { count } = await db.liveGuest.updateMany({
      where: { liveId: room.id, accountId, status: "JOINED" },
      data: { status: "LEFT", updatedAt: now() },
    });
    if (count) await changed(room.id);
  }

  const here = (socket) => {
    const at = socket.data.live;
    if (!at || !at.room.peers.has(socket.id))
      throw new AppError(409, "GONE", "errors.conflict");
    return at;
  };
  const SIDES = { send: "send", receive: "receive" };

  async function transport(socket, { side }) {
    const { room, peer } = here(socket);
    if (!Object.hasOwn(SIDES, side ?? "")) return { error: "INVALID" };
    const made = await worker.createTransport(room.router);
    if (!room.peers.has(socket.id)) {
      made.close();
      return { error: "GONE" };
    }
    peer[side]?.close();
    peer[side] = made;
    if (side === "send")
      await made.setMaxIncomingBitrate(MAX_BITRATE).catch(() => {});
    return {
      id: made.id,
      iceParameters: made.iceParameters,
      iceCandidates: made.iceCandidates,
      dtlsParameters: made.dtlsParameters,
    };
  }
  async function connect(socket, { side, dtlsParameters }) {
    const { peer } = here(socket);
    if (!Object.hasOwn(SIDES, side ?? "") || !peer[side])
      return { error: "INVALID" };
    await peer[side].connect({ dtlsParameters });
    return { ok: true };
  }

  async function produce(socket, { kind, rtpParameters }) {
    const { room, peer } = here(socket);
    if (!["audio", "video"].includes(kind) || !peer.send)
      return { error: "INVALID" };
    const { accountId } = peer;
    // Танҳо пахшкунанда ва меҳмони қабулшуда видео мефиристанд.
    if (
      accountId !== room.ownerId &&
      !(await service.isJoined(room.id, accountId))
    )
      return { error: "FORBIDDEN" };
    const producer = await peer.send.produce({ kind, rtpParameters });
    if (!room.peers.has(socket.id)) {
      producer.close();
      return { error: "GONE" };
    }
    peer.producers.get(kind)?.close();
    peer.producers.set(kind, producer);
    for (const other of room.peers.values())
      if (other !== peer)
        other.socket.emit("live:producer", {
          liveId: room.id,
          producer: { id: producer.id, accountId, source: kind, paused: false },
        });
    return { id: producer.id };
  }

  async function consume(socket, { producerId, rtpCapabilities }) {
    const { room, peer } = here(socket);
    if (
      !peer.receive ||
      typeof producerId !== "string" ||
      !room.router.canConsume({ producerId, rtpCapabilities })
    )
      return { error: "GONE" };
    const consumer = await peer.receive.consume({
      producerId,
      rtpCapabilities,
      paused: true,
    });
    peer.consumers ??= new Map();
    peer.consumers.set(consumer.id, consumer);
    consumer.on("transportclose", () => peer.consumers.delete(consumer.id));
    consumer.on("producerclose", () => {
      peer.consumers.delete(consumer.id);
      socket.emit("live:producer-closed", { liveId: room.id, producerId });
    });
    return {
      id: consumer.id,
      producerId,
      kind: consumer.kind,
      rtpParameters: consumer.rtpParameters,
    };
  }
  async function resume(socket, { consumerId }) {
    const { peer } = here(socket);
    await peer.consumers?.get(consumerId)?.resume();
    return { ok: true };
  }

  // Микрофон ё камераи худ. Пахшкунанда микрофони меҳмонро танҳо хомӯш мекунад (015-AC23).
  async function pause(socket, { source, paused, accountId }) {
    const { room, peer } = here(socket);
    if (typeof paused !== "boolean") return { error: "INVALID" };
    const other = accountId !== undefined && accountId !== peer.accountId;
    if (
      other &&
      (peer.accountId !== room.ownerId || source !== "audio" || !paused)
    )
      return { error: "FORBIDDEN" };
    for (const target of other ? peersOf(room, accountId) : [peer]) {
      const producer = target.producers.get(source);
      if (!producer) continue;
      await (paused ? producer.pause() : producer.resume());
      if (other) target.socket.emit("live:muted", { liveId: room.id });
      send(room, "live:paused", { producerId: producer.id, paused });
    }
    return { ok: true };
  }

  function heart(socket, { count }) {
    const at = socket.data.live;
    if (!at || !Number.isInteger(count) || count < 1) return;
    const { room, peer } = at;
    const second = Math.floor(Date.now() / 1000);
    if (peer.hearts.at !== second) peer.hearts = { at: second, count: 0 };
    const left = Math.min(count, HEARTS - peer.hearts.count);
    if (left <= 0) return;
    peer.hearts.count += left;
    room.hearts += left;
  }

  const answer = (work) => async (input, ack) => {
    let result;
    try {
      result = await work(input ?? {});
    } catch (error) {
      if (!(error instanceof AppError)) log(error);
      result = { error: error instanceof AppError ? error.code : "INTERNAL" };
    }
    if (typeof ack === "function") ack(result ?? { ok: true });
  };

  // Ҳуқуқ ҳар 2 сония аз нав санҷида мешавад, танҳо барои эфирҳои кушода.
  async function recheck(room) {
    const row = await db.live.findUnique({
      where: { id: room.id },
      select: {
        id: true,
        ownerId: true,
        audience: true,
        status: true,
        owner: { select: { state: true, visibility: true } },
      },
    });
    if (!row || row.status !== "LIVE") return;
    if (row.owner.state !== "ACTIVE" || row.owner.visibility !== "PUBLIC")
      return finish(room.id, "HOST_GONE");
    const ids = [
      ...new Set([...room.peers.values()].map((peer) => peer.accountId)),
    ].filter((id) => id !== room.ownerId);
    const allowed = await allowedAccounts(db, row, ids);
    for (const id of ids.filter((one) => !allowed.has(one))) {
      const { count } = await db.liveGuest.updateMany({
        where: { liveId: room.id, accountId: id, status: "JOINED" },
        data: { status: "REMOVED", updatedAt: now() },
      });
      kick(room, id, "UNAVAILABLE");
      if (count) await changed(room.id);
    }
  }
  async function endOld() {
    const at = now().getTime();
    const rows = await db.live.findMany({
      where: {
        status: "LIVE",
        OR: [
          { hostLostAt: { lt: new Date(at - HOST_WAIT) } },
          { startedAt: { lt: new Date(at - MAX_MS) } },
        ],
      },
      select: { id: true, hostLostAt: true },
    });
    for (const row of rows)
      await finish(row.id, row.hostLostAt ? "HOST_LOST" : "TIME");
  }
  let turn = 0;
  let timer;
  let running = null;
  const tick = () => {
    turn += 1;
    running ??= (async () => {
      for (const room of [...open.values()]) await recheck(room);
      if (open.size || turn % 5 === 0) await endOld();
      if (turn % 15 === 0) await recordings.sweep();
    })()
      .catch(log)
      .finally(() => {
        running = null;
      });
    return running;
  };

  return {
    service,
    finish,
    changed: (id) => changed(id).catch(log),
    kick(id, accountId, reason) {
      const room = open.get(id);
      if (room) kick(room, accountId, reason);
    },
    viewers: (id) => (open.has(id) ? viewersOf(open.get(id)) : []),
    isIn: (id, accountId) =>
      open.has(id) && peersOf(open.get(id), accountId).length > 0,
    // Шарҳи пинҳонро танҳо нависандааш мебинад, шарҳи шахси Block-шударо ҳеҷ яке аз ду тараф.
    async comment(id, { comment, hidden, hostId }) {
      const room = open.get(id);
      if (!room) return;
      const { id: authorId } = comment.author;
      if (comment.kind === "QUESTION")
        return hidden
          ? undefined
          : send(room, "live:question", {}, (one) => one === hostId);
      const ids = [...room.peers.values()].map((peer) => peer.accountId);
      const blocked = await blockedWith(db, authorId, [...new Set(ids)]);
      send(room, "live:comment", { comment }, (one) =>
        hidden ? one === authorId : !blocked.has(one),
      );
    },
    commentRemoved(id, commentId) {
      const room = open.get(id);
      if (room) send(room, "live:comment-removed", { commentId });
    },
    started: () => live.io.emit("live:changed"),

    attach(socket) {
      for (const [event, work] of [
        ["live:join", join],
        ["live:transport", transport],
        ["live:connect", connect],
        ["live:produce", produce],
        ["live:consume", consume],
        ["live:resume", resume],
        ["live:pause", pause],
        ["live:leave", (one) => leave(one)],
      ])
        socket.on(
          event,
          answer((input) => work(socket, input)),
        );
      socket.on("live:heart", (input) => heart(socket, input ?? {}));
    },
    dropped: (socket) => leave(socket),

    start() {
      // Сервер аз нав оғоз шуд: пахшкунандаҳо 60 сония барои баргаштан доранд (015-AC28).
      db.live
        .updateMany({
          where: { status: "LIVE", hostLostAt: null },
          data: { hostLostAt: now() },
        })
        .catch(log);
      timer = setInterval(tick, TICK);
      timer.unref();
    },
    async close() {
      clearInterval(timer);
      await running;
      for (const room of [...open.values()]) shut(room);
      await worker.close();
    },
  };
}
