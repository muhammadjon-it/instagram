import { createServer } from 'node:http';
import { pathToFileURL } from 'node:url';
import { createApp } from './app.js';
import { loadConfig } from './config.js';
import { getDb } from './db/client.js';

export function createHttpServer({ app = createApp(), config = loadConfig() } = {}) {
  return createServer(async (req, res) => {
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    let body = {};
    if (chunks.length) {
      try { body = JSON.parse(Buffer.concat(chunks).toString('utf8')); } catch { body = {}; }
    }
    const [path, search = ''] = req.url.split('?');
    const query = Object.fromEntries(new URLSearchParams(search));
    const result = await app.inject({ method: req.method, path, query, body, headers: req.headers });
    res.writeHead(result.statusCode, { 'content-type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify(result.body));
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const config = loadConfig();
  createHttpServer({ app: createApp({ db: getDb() }), config }).listen(config.port, () => console.log(`Instagram API listening on ${config.port}`));
}
