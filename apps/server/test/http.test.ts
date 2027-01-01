import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { createAvalonServer, type AvalonServer } from '../src/app';
import { call, connect, expectOk, startServer, tempDir } from './helpers';

let server: AvalonServer | null = null;
afterEach(async () => {
  await server?.close();
  server = null;
});

describe('HTTP API', () => {
  it('health, lan, room summary, QR, fallback page', async () => {
    const s = await startServer();
    server = s.server;
    expect(await (await fetch(`${s.url}/api/health`)).json()).toEqual({
      ok: true,
      version: '0.1.0',
    });
    const lan = (await (await fetch(`${s.url}/api/lan`)).json()) as { urls: string[] };
    expect(lan.urls).toEqual(['http://lan.test:5170']);
    const missing = await fetch(`${s.url}/api/rooms/ABCD`);
    expect(missing.status).toBe(404);
    expect(await missing.json()).toMatchObject({ exists: false });

    const host = await connect(s.url);
    const { roomCode } = expectOk(await call(host, 'room:create', {}));
    const sum = await (await fetch(`${s.url}/api/rooms/${roomCode.toLowerCase()}`)).json();
    expect(sum).toEqual({
      exists: true,
      roomCode,
      status: 'lobby',
      playerCount: 0,
    });
    expect(JSON.stringify(sum)).not.toContain('Token');
    expect(await (await fetch(`${s.url}/api/qr.svg`)).text()).toContain('<svg');
    expect((await fetch(`${s.url}/api/nope`)).status).toBe(404);
    expect((await fetch(`${s.url}/api/dev/rooms/${roomCode}/state`)).status).toBe(404); // dev off
    expect(await (await fetch(`${s.url}/`)).text()).toContain('Abalon server');
    host.close();
  });

  it('dev endpoint exposes full state only with --dev', async () => {
    const s = await startServer(null, true);
    server = s.server;
    const host = await connect(s.url);
    const { roomCode } = expectOk(await call(host, 'room:create', {}));
    const snap = (await (await fetch(`${s.url}/api/dev/rooms/${roomCode}/state`)).json()) as {
      code: string;
    };
    expect(snap.code).toBe(roomCode);
    expect(JSON.stringify(snap)).not.toMatch(/hostToken|terminalToken/);
    host.close();
  });

  it('serves the built web app with SPA fallback and blocks traversal', async () => {
    const pub = tempDir();
    mkdirSync(join(pub, 'assets'));
    writeFileSync(join(pub, 'index.html'), '<html>APP</html>');
    writeFileSync(join(pub, 'assets', 'a.js'), 'console.log(1)');
    server = createAvalonServer({ port: 0, host: '127.0.0.1', dataDir: null, publicDir: pub });
    const port = await server.listen();
    const base = `http://127.0.0.1:${port}`;
    expect(await (await fetch(`${base}/secret/ABCD`)).text()).toBe('<html>APP</html>');
    const js = await fetch(`${base}/assets/a.js`);
    expect(js.headers.get('content-type')).toContain('javascript');
    expect(js.headers.get('cache-control')).toContain('immutable');
    expect((await fetch(`${base}/missing.png`)).status).toBe(404);
    // Traversal attempts resolve inside the public dir (→ SPA index), never to real files.
    expect(await (await fetch(`${base}/..%2f..%2f..%2fetc%2fpasswd`)).text()).toBe(
      '<html>APP</html>',
    );
    expect(await (await fetch(`${base}/%2e%2e/%2e%2e/etc/hosts`)).text()).toBe('<html>APP</html>');
    expect((await fetch(`${base}/%E0%A4%A`)).status).toBe(400);
    expect((await fetch(`${base}/`, { method: 'POST' })).status).toBe(405);
  });
});
