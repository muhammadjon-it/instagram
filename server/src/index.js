import { createServer } from 'node:http';
import { createApp } from './app.js';
import { loadConfig } from './config.js';

const app = createApp();
const config = loadConfig();
createServer(async (req, res) => {
  const result = await app.inject({ method: req.method, path: req.url });
  res.writeHead(result.statusCode, { 'content-type': 'application/json' });
  res.end(JSON.stringify(result.body));
}).listen(config.port, () => console.log(`Instagram API listening on ${config.port}`));
