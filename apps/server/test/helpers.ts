import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type {
  AckDataOf,
  AckResult,
  ClientToServerEvents,
  HostState,
  PayloadOf,
  PayloadSchemas,
  ServerToClientEvents,
} from '@avalon/protocol';
import { io as ioc, type Socket } from 'socket.io-client';
import { createAvalonServer, type AvalonServer } from '../src/app';

export type Client = Socket<ServerToClientEvents, ClientToServerEvents> & {
  /** Every push received, in order (for leak checks). */
  received: { event: string; payload: unknown }[];
  host: HostState | null;
};

export function tempDir(): string {
  return mkdtempSync(join(tmpdir(), 'avalon-test-'));
}

export async function startServer(
  dataDir: string | null = null,
  dev = false,
): Promise<{ server: AvalonServer; url: string }> {
  const server = createAvalonServer({
    port: 0,
    host: '127.0.0.1',
    dataDir,
    publicDir: null,
    dev,
    publicBaseUrl: 'http://lan.test:5170',
  });
  const port = await server.listen();
  return { server, url: `http://127.0.0.1:${port}` };
}

export async function connect(url: string): Promise<Client> {
  const s = ioc(url, { transports: ['websocket'], forceNew: true, reconnection: false }) as Client;
  s.received = [];
  s.host = null;
  s.on('state:host', (h) => {
    s.received.push({ event: 'state:host', payload: h });
    if (!s.host || h.lobby.revision >= s.host.lobby.revision) s.host = h;
  });
  s.on('room:closed', (k) => s.received.push({ event: 'room:closed', payload: k }));
  await new Promise<void>((resolve, reject) => {
    s.once('connect', () => resolve());
    s.once('connect_error', reject);
  });
  return s;
}

export function call<E extends keyof PayloadSchemas>(
  s: Client,
  event: E,
  payload: PayloadOf<E> | Record<string, unknown>,
): Promise<AckResult<AckDataOf<E>>> {
  return new Promise((resolve) => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (s.emit as any)(event, payload, resolve);
  });
}

/** Raw emit for malformed payload tests. */
export function rawCall(s: Client, event: string, payload: unknown): Promise<AckResult<unknown>> {
  return new Promise((resolve) => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (s.emit as any)(event, payload, resolve);
  });
}

export async function waitFor(pred: () => boolean, ms = 3000): Promise<void> {
  const start = Date.now();
  while (!pred()) {
    if (Date.now() - start > ms) throw new Error('waitFor timed out');
    await new Promise((r) => setTimeout(r, 5));
  }
}

export function expectOk<T>(r: AckResult<T>): T {
  if (!r.ok) throw new Error(`${r.error.code}: ${r.error.message}`);
  return r.data;
}

/** Wait until every client has seen the room's latest revision. */
export async function settle(server: AvalonServer, code: string, clients: Client[]): Promise<void> {
  const rev = () => server.rooms.get(code)!.revision;
  await waitFor(() => clients.every((c) => (c.host?.lobby.revision ?? -1) >= rev()));
}
