import { createReadStream, existsSync, statSync } from 'node:fs';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { extname, join, normalize, resolve, sep } from 'node:path';

const MIME: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.webmanifest': 'application/manifest+json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.mp3': 'audio/mpeg',
  '.m4a': 'audio/mp4',
  '.ogg': 'audio/ogg',
  '.wav': 'audio/wav',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
};

const FALLBACK = `<!doctype html><meta charset="utf-8"><title>Abalon</title>
<body style="font-family:system-ui,sans-serif;padding:24px">
<h1>Abalon server</h1><p>Hello! The game server is running.</p>
<p>The web app has not been built yet. In development open the Vite URL (port 5173), or run <code>pnpm build</code>.</p>`;

/** Serves the built web app with an SPA fallback to index.html. Path traversal safe. */
export function serveStatic(
  req: IncomingMessage,
  res: ServerResponse,
  publicDir: string | null,
): void {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405).end();
    return;
  }
  const index = publicDir ? join(publicDir, 'index.html') : null;
  if (!publicDir || !index || !existsSync(index)) {
    res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }).end(FALLBACK);
    return;
  }
  const root = resolve(publicDir);
  let pathname: string;
  try {
    pathname = decodeURIComponent(new URL(req.url ?? '/', 'http://x').pathname);
  } catch {
    res.writeHead(400).end();
    return;
  }
  const file = resolve(root, '.' + normalize(pathname));
  const inside = file === root || file.startsWith(root + sep);
  let target = index;
  if (inside && existsSync(file) && statSync(file).isFile()) {
    target = file;
  } else if (extname(pathname)) {
    res.writeHead(404, { 'content-type': 'text/plain' }).end('Not found');
    return;
  }
  const immutable = target.includes(`${sep}assets${sep}`);
  res.writeHead(200, {
    'content-type': MIME[extname(target).toLowerCase()] ?? 'application/octet-stream',
    'cache-control': immutable ? 'public, max-age=31536000, immutable' : 'no-cache',
  });
  if (req.method === 'HEAD') {
    res.end();
    return;
  }
  createReadStream(target).pipe(res);
}
