/**
 * CLI entry: `pnpm host` (bundled) or `pnpm dev` (tsx). Prints the LAN URL and QR code.
 *   --dev          dev helpers + join URLs point at the Vite dev server (5173)
 *   --open         open the host board in the default browser
 *   PORT, HOST, DATA_DIR, PUBLIC_DIR, PUBLIC_URL env vars override defaults.
 */
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createAvalonServer } from './app';
import { qrTerminal } from './lan';
import { VERSION } from './version';

const args = new Set(process.argv.slice(2));
const dev = args.has('--dev');
const here = dirname(fileURLToPath(import.meta.url));

function findPublicDir(): string | null {
  if (process.env.PUBLIC_DIR) return resolve(process.env.PUBLIC_DIR);
  for (const c of [join(here, 'public'), join(here, '../../web/dist')]) {
    if (existsSync(join(c, 'index.html'))) return c;
  }
  return null;
}

function openBrowser(url: string): void {
  const cmd =
    process.platform === 'darwin' ? 'open' : process.platform === 'win32' ? 'cmd' : 'xdg-open';
  const cmdArgs = process.platform === 'win32' ? ['/c', 'start', '', url] : [url];
  try {
    spawn(cmd, cmdArgs, { stdio: 'ignore', detached: true }).unref();
  } catch {
    /* ignore: the URL is printed anyway */
  }
}

const port = Number(process.env.PORT ?? 5170);
const server = createAvalonServer({
  port,
  host: process.env.HOST ?? '0.0.0.0',
  dataDir: resolve(process.env.DATA_DIR ?? join(process.cwd(), 'data')),
  publicDir: dev ? null : findPublicDir(),
  dev,
  publicPort: dev ? 5173 : undefined,
  publicBaseUrl: process.env.PUBLIC_URL,
});

server
  .listen()
  .then(async (bound) => {
    const base = server.joinBaseUrl();
    const local = `http://localhost:${dev ? 5173 : bound}`;
    console.log(`\n  Abalon v${VERSION}${dev ? ' (dev)' : ''}`);
    console.log(`  Host board (this computer): ${local}`);
    console.log(`  On the same wifi/hotspot: ${base}`);
    console.log(`  Restored rooms: ${server.rooms.all().length}\n`);
    console.log(await qrTerminal(base));
    if (args.has('--open')) openBrowser(local);
  })
  .catch((e: unknown) => {
    const code = (e as { code?: string }).code;
    if (code === 'EADDRINUSE')
      console.error(`Port ${port} is busy. Close the other copy or set PORT=5171.`);
    else console.error(e);
    process.exit(1);
  });

for (const sig of ['SIGINT', 'SIGTERM'] as const) {
  process.on(sig, () => {
    void server.close().then(() => process.exit(0));
  });
}
