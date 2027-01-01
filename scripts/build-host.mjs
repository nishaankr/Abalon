// Builds the shareable host folder: dist/avalon-host/
//   server.mjs   single-file bundled server (Node >= 20, no node_modules needed)
//   public/      built web app
//   start.command / start.bat / start.sh   double-click launchers
//   README.txt
// Zip the folder and share it. Run `pnpm build` (web first) — `pnpm host` does both.
import { build } from 'esbuild';
import { chmodSync, cpSync, existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, 'dist', 'avalon-host');
const webDist = join(root, 'apps', 'web', 'dist');

if (!existsSync(join(webDist, 'index.html'))) {
  console.error(
    'apps/web/dist is missing. Run `pnpm --filter @avalon/web build` first (or `pnpm build`).',
  );
  process.exit(1);
}

// Keep any game snapshots a host already has in dist/avalon-host/data.
for (const entry of [
  'server.mjs',
  'public',
  'start.command',
  'start.bat',
  'start.sh',
  'README.txt',
]) {
  rmSync(join(out, entry), { recursive: true, force: true });
}
mkdirSync(out, { recursive: true });

await build({
  entryPoints: [join(root, 'apps', 'server', 'src', 'index.ts')],
  outfile: join(out, 'server.mjs'),
  bundle: true,
  platform: 'node',
  format: 'esm',
  target: 'node20',
  minify: false,
  legalComments: 'none',
  // ws optional native accelerators: absent is fine.
  external: ['bufferutil', 'utf-8-validate'],
  // CJS dependencies call require() for Node built-ins.
  banner: {
    js: "import { createRequire as __cr } from 'node:module'; const require = __cr(import.meta.url);",
  },
  logLevel: 'warning',
});

cpSync(webDist, join(out, 'public'), { recursive: true });

const nodeCheck = `node -e "process.exit(Number(process.versions.node.split('.')[0]) >= 20 ? 0 : 1)"`;

writeFileSync(
  join(out, 'start.command'),
  `#!/bin/bash
# macOS: double-click to host a game night.
cd "$(dirname "$0")"
if ! command -v node >/dev/null 2>&1 || ! ${nodeCheck}; then
  echo "Abalon needs Node.js 20 or newer. Install it from https://nodejs.org and try again."
  read -r -p "Press Enter to close."
  exit 1
fi
node server.mjs --open
read -r -p "Server stopped. Press Enter to close."
`,
);
writeFileSync(
  join(out, 'start.sh'),
  `#!/usr/bin/env bash
# Linux: ./start.sh
cd "$(dirname "$0")"
command -v node >/dev/null 2>&1 && ${nodeCheck} || { echo "Node.js 20+ is required: https://nodejs.org"; exit 1; }
exec node server.mjs --open
`,
);
writeFileSync(
  join(out, 'start.bat'),
  `@echo off\r
rem Windows: double-click to host a game night.\r
cd /d "%~dp0"\r
where node >nul 2>nul || (echo Abalon needs Node.js 20 or newer: https://nodejs.org & pause & exit /b 1)\r
${nodeCheck} || (echo Abalon needs Node.js 20 or newer: https://nodejs.org & pause & exit /b 1)\r
node server.mjs --open\r
pause\r
`,
);
chmodSync(join(out, 'start.command'), 0o755);
chmodSync(join(out, 'start.sh'), 0o755);

writeFileSync(
  join(out, 'README.txt'),
  `ABALON — host a game night (no internet needed)

1. Install Node.js 20+ once (https://nodejs.org) on the host computer.
2. Put the computer and ONE phone on the same wifi, or connect the computer to the
   phone's hotspot (mobile data can be OFF).
3. Start the server:
     macOS:   double-click start.command (first time: right-click > Open)
     Windows: double-click start.bat (allow access on private networks if asked)
     Linux:   ./start.sh
4. The game opens in your browser. Press "Laptop + phone" and type the players' names.
5. Scan the QR code with the one phone you will pass around for secrets.

No laptop? Press "One phone only" to play on a single phone or computer.

Games are saved in the "data" folder next to this file, so restarting resumes the game.
Settings: PORT=5171 to change the port.
`,
);

console.log(`Built ${out}`);
