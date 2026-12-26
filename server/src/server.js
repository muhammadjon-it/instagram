import { createServer } from "node:http";
import { pathToFileURL } from "node:url";
import { createApp } from "./app.js";
import { authenticate as sessionAuthenticate } from "./middleware/auth.js";
import { loadConfig } from "./config.js";
import { createLive } from "./live.js";
import { createLiveRooms } from "./liveRoom/rooms.js";
import { getDb } from "./db/client.js";
import { createMailer } from "./mail/mailer.js";
import { createSms } from "./sms/sms.js";
import { createSafeLogger } from "./utils/logger.js";
import { createMediaPipeline } from "./media/pipeline.js";
import { createDatabaseStorage } from "./media/databaseStorage.js";
import { createPrivateStorage } from "./media/storage.js";
import { createUploadService } from "./media/uploads.js";
import { createAccountRemoval } from "./services/accountRemoval.js";
import { createCalls } from "./services/call.js";
import { createChatEvents } from "./services/chatEvents.js";
import { createConversationService } from "./services/conversation.js";
import { createLiveRecordings } from "./services/liveRecording.js";
import { createMessageService } from "./services/message.js";
import { createRankedLists } from "./services/rankedLists.js";
import { createScheduler } from "./services/scheduled.js";

// Файли 500 МБ бо интернети суст аз 5 дақиқаи пешфарзи Node зиёдтар меравад.
const REQUEST_TIMEOUT = 2 * 60 * 60 * 1000;

// Ҳамаи қисмҳои серверро пайваст мекунад. Санҷишҳо онро бо базаи худ ва authenticate-и санҷишӣ месозанд.
export function createStack({
  db,
  config = loadConfig(),
  authenticate = sessionAuthenticate,
  optimize,
  render,
  retryMs,
  sweepMs,
  write,
  now = () => new Date(),
  liveCheckMs,
  liveGraceMs,
  callRingMs,
  callGraceMs,
  mailer = createMailer(config),
  sms = createSms(config),
} = {}) {
  const logger = createSafeLogger(write);
  const files = createPrivateStorage({ root: config.mediaRoot });
  const storage =
    config.fileStore === "database" ? createDatabaseStorage(files, db) : files;
  const pipeline = createMediaPipeline({
    db,
    storage,
    logger,
    ...(optimize ? { optimize } : {}),
    ...(render ? { render } : {}),
    ...(retryMs ? { retryMs } : {}),
    ...(sweepMs ? { sweepMs } : {}),
  });
  const uploads = createUploadService({ db, storage });
  const removal = createAccountRemoval({ db, storage, now, logger });
  const live = createLive({
    db,
    authenticate,
    origins: config.origins,
    now,
    logger,
    checkMs: liveCheckMs,
    graceMs: liveGraceMs,
  });
  const chatEvents = createChatEvents({ db, live, logger });
  live.useEvents(chatEvents);
  const calls = createCalls({
    db,
    live,
    chatEvents,
    now,
    logger,
    iceServers: config.iceServers,
    channelMinFollowers: config.channelMinFollowers,
    ringMs: callRingMs,
    graceMs: callGraceMs,
  });
  live.useCalls(calls);
  const liveRecordings = createLiveRecordings({ db, storage, now, logger });
  const liveRooms = createLiveRooms({
    db,
    live,
    config: config.broadcast,
    recordings: liveRecordings,
    now,
    logger,
  });
  live.useRooms(liveRooms);
  const scheduler = createScheduler({
    db,
    live,
    storage,
    chatEvents,
    now,
    logger,
  });
  const app = createApp({
    db,
    authenticate,
    logger,
    storage,
    pipeline,
    uploads,
    now,
    mailer,
    sms,
    live,
    liveRooms,
    liveRecordings,
    liveConfig: config.broadcast,
    chatEvents,
    rankedLists: createRankedLists({ now }),
    origins: config.origins,
    secure: config.secure,
    totpKey: config.totpKey,
  });
  const server = createServer({ requestTimeout: REQUEST_TIMEOUT }, app);
  live.attach(server);
  return {
    app,
    server,
    storage,
    pipeline,
    live,
    liveRooms,
    removal,
    scheduler,
    logger,
    services: {
      conversations: createConversationService(db),
      messages: createMessageService(db),
    },
    async close() {
      pipeline.close();
      await removal.close();
      await scheduler.close();
      calls.close();
      await liveRooms.close();
      live.close();
      await new Promise((resolve) => {
        server.close(resolve);
        server.closeAllConnections();
      });
    },
  };
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  const config = loadConfig();
  const { server, pipeline, removal, scheduler, liveRooms } = createStack({
    db: getDb(),
    config,
  });
  server.listen(config.port, () => {
    console.log(`Instagram API listening on ${config.port}`);
    pipeline.start();
    removal.start();
    scheduler.start();
    liveRooms.start();
  });
}
