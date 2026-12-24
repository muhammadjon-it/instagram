import { createServer } from 'node:http';
import { pipeline as pipe } from 'node:stream/promises';
import { pathToFileURL } from 'node:url';
import { createApp, failure } from './app.js';
import { authenticate as sessionAuthenticate } from './auth/authenticate.js';
import { loadConfig } from './config.js';
import { getDb } from './db/client.js';
import { appError } from './http/errors.js';
import { createSafeLogger } from './http/logger.js';
import { createMediaPipeline } from './media/pipeline.js';
import { createPrivateStorage } from './media/storage.js';
import { createUploadService } from './media/uploads.js';
import { attachDirectTransport, createDirectHub } from './realtime/direct.js';
import { createConversationService } from './services/conversation.js';
import { createMessageService } from './services/message.js';

const MAX_JSON_BYTES = 1_000_000;

async function readJson(req) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > MAX_JSON_BYTES) throw appError(413, 'BODY_TOO_LARGE');
    chunks.push(chunk);
  }
  if (!size) return {};
  let body;
  try { body = JSON.parse(Buffer.concat(chunks).toString('utf8')); } catch { throw appError(400, 'INVALID_JSON'); }
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw appError(400, 'INVALID_JSON');
  return body;
}

export function createHttpServer({ app = createApp(), logger = createSafeLogger() } = {}) {
  return createServer(async (req, res) => {
    let result;
    try {
      const [path, search = ''] = req.url.split('?');
      const query = Object.fromEntries(new URLSearchParams(search));
      const raw = app.wantsStream(req.method, path);
      const body = raw ? {} : await readJson(req);
      result = await app.inject({ method: req.method, path, query, body, headers: req.headers, stream: raw ? req : undefined });
    } catch (error) {
      result = failure(error, logger, { method: req.method });
    }
    try {
      // Агар бадани дархост то охир хонда нашуда бошад, пайваст дубора истифода намешавад.
      if (!req.complete) res.setHeader('connection', 'close');
      if (result.stream) {
        res.writeHead(result.statusCode, result.headers);
        await pipe(result.stream, res);
      } else {
        const text = JSON.stringify(result.body);
        res.writeHead(result.statusCode, { 'content-type': 'application/json; charset=utf-8', ...result.headers });
        res.end(text);
      }
    } catch (error) {
      logger.error('response.failed', { errorName: error.name, errorCode: error.code });
      if (!res.headersSent) res.writeHead(500);
      res.end();
    }
  });
}

// Ҳамаи қисмҳои серверро пайваст мекунад. Санҷишҳо онро бо базаи худ ва authenticate-и санҷишӣ месозанд.
export function createStack({ db, config = loadConfig(), authenticate = sessionAuthenticate, optimize, retryMs, write } = {}) {
  const logger = createSafeLogger(write);
  const storage = createPrivateStorage({ root: config.mediaRoot });
  const pipeline = createMediaPipeline({ db, storage, logger, ...(optimize ? { optimize } : {}), ...(retryMs ? { retryMs } : {}) });
  const uploads = createUploadService({ db, storage });
  const messages = createMessageService(db);
  const hub = createDirectHub({ send: (input) => messages.send(input) });
  const app = createApp({ db, authenticate, logger, storage, pipeline, uploads, hub });
  const server = createHttpServer({ app, logger });
  const direct = attachDirectTransport({ server, hub, authenticate, logger });
  return {
    app, server, storage, pipeline, hub, logger, services: { conversations: createConversationService(db), messages },
    async close() {
      pipeline.close();
      direct.close();
      await new Promise((resolve) => { server.close(resolve); server.closeAllConnections(); });
    },
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const config = loadConfig();
  const { server, pipeline, logger } = createStack({ db: getDb(), config });
  server.listen(config.port, () => {
    console.log(`Instagram API listening on ${config.port}`);
    pipeline.resume().catch((error) => logger.error('media.resume_failed', { errorName: error.name, errorCode: error.code }));
  });
}
