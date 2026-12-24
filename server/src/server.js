import { createServer } from "node:http";
import { pathToFileURL } from "node:url";
import { createApp } from "./app.js";
import { authenticate as sessionAuthenticate } from "./middleware/auth.js";
import { loadConfig } from "./config.js";
import { getDb } from "./db/client.js";
import { createMailer } from "./mail/mailer.js";
import { createSafeLogger } from "./utils/logger.js";
import { createMediaPipeline } from "./media/pipeline.js";
import { createPrivateStorage } from "./media/storage.js";
import { createUploadService } from "./media/uploads.js";
import { createConversationService } from "./services/conversation.js";
import { createMessageService } from "./services/message.js";

// Ҳамаи қисмҳои серверро пайваст мекунад. Санҷишҳо онро бо базаи худ ва authenticate-и санҷишӣ месозанд.
export function createStack({
  db,
  config = loadConfig(),
  authenticate = sessionAuthenticate,
  optimize,
  retryMs,
  sweepMs,
  write,
  now,
  mailer = createMailer(config),
} = {}) {
  const logger = createSafeLogger(write);
  const storage = createPrivateStorage({ root: config.mediaRoot });
  const pipeline = createMediaPipeline({
    db,
    storage,
    logger,
    ...(optimize ? { optimize } : {}),
    ...(retryMs ? { retryMs } : {}),
    ...(sweepMs ? { sweepMs } : {}),
  });
  const uploads = createUploadService({ db, storage });
  const messages = createMessageService(db);
  const app = createApp({
    db,
    authenticate,
    logger,
    storage,
    pipeline,
    uploads,
    now,
    mailer,
    origins: config.origins,
    secure: config.secure,
  });
  const server = createServer(app);
  return {
    app,
    server,
    storage,
    pipeline,
    logger,
    services: { conversations: createConversationService(db), messages },
    async close() {
      pipeline.close();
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
  const { server, pipeline } = createStack({ db: getDb(), config });
  server.listen(config.port, () => {
    console.log(`Instagram API listening on ${config.port}`);
    pipeline.start();
  });
}
