import { createServer } from 'node:http';
import { createApp } from './app.js';
import { loadConfig } from './config.js';

export function createHttpServer({ app = createApp(), config = loadConfig() } = {}) {
  return createServer(async (req, res) => {
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    let body = {};
    if (chunks.length) {
      try { body = JSON.parse(Buffer.concat(chunks).toString('utf8')); } catch { body = {}; }
    }
    const result = await app.inject({ method: req.method, path: req.url?.split('?')[0], body, headers: req.headers });
    res.writeHead(result.statusCode, { 'content-type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify(result.body));
  });
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const config = loadConfig();
  createHttpServer().listen(config.port, () => console.log(`Instagram API listening on ${config.port}`));
}
