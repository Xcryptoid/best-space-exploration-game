// A tiny static file server for local play: serves this directory's game/
// on http://localhost:8080 (or $PORT). Standard library only, no
// dependencies. Open http://localhost:8080/?seed=1 to replay the same system,
// or ?shot=cover|scan|route|complete&seed=1 for the staged screenshots.

import { createServer } from 'node:http';
import { readFileSync, existsSync } from 'node:fs';
import { join, extname } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = fileURLToPath(new URL('.', import.meta.url));
const port = Number.parseInt(process.env.PORT ?? '8080', 10) || 8080;

const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
};

const server = createServer((request, response) => {
  const url = new URL(request.url ?? '/', 'http://localhost');
  const path = url.pathname === '/' ? '/index.html' : url.pathname;
  const file = join(here, 'game', path);
  if (!file.startsWith(join(here, 'game')) || !existsSync(file)) {
    response.writeHead(404, { 'content-type': 'text/plain' });
    response.end('not found\n');
    return;
  }
  try {
    const body = readFileSync(file);
    response.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' });
    response.end(body);
  } catch {
    response.writeHead(500, { 'content-type': 'text/plain' });
    response.end('read failed\n');
  }
});

server.listen(port, () => {
  console.log(`Vela Drift serving on http://localhost:${port}`);
});
