// PITCHFLARE — local static server for play-testing (Node standard library
// only). Serves game/ at http://localhost:8080. No build step, no network.

import { createServer } from 'node:http';
import { createReadStream } from 'node:fs';
import { extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const GAME_DIR = join(fileURLToPath(new URL('.', import.meta.url)), 'game');
const MIME = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.mjs': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
};

const server = createServer((req, res) => {
  const url = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  const path = join(GAME_DIR, url === '/' ? 'index.html' : url);
  if (!path.startsWith(GAME_DIR)) {
    res.writeHead(403);
    res.end();
    return;
  }
  const stream = createReadStream(path);
  stream.on('open', () => {
    res.writeHead(200, { 'Content-Type': MIME[extname(path)] ?? 'application/octet-stream' });
    stream.pipe(res);
  });
  stream.on('error', () => {
    res.writeHead(404);
    res.end('not found');
  });
});

server.listen(8080, '127.0.0.1', () => {
  console.log('PITCHFLARE at http://localhost:8080');
});
