import {
  createServer,
  type IncomingMessage,
  type Server as HttpServer,
  type ServerResponse,
} from 'node:http';
import type { AddressInfo } from 'node:net';
import type { Health, LanInfo, RoomSummary } from '@avalon/protocol';
import { Server } from 'socket.io';
import { baseUrls, qrSvg } from './lan';
import type { RoomDeps } from './room';
import { cryptoDeps, RoomManager } from './rooms';
import { SnapshotStore } from './snapshot';
import { attachSocketHandlers, type AvalonIo } from './socket';
import { serveStatic } from './static';
import { VERSION } from './version';

export interface ServerOptions {
  port: number;
  /** Interface to bind; '0.0.0.0' for LAN. */
  host?: string;
  /** null disables snapshots. */
  dataDir: string | null;
  /** Built web app directory; null serves a fallback hello page. */
  publicDir: string | null;
  /** Dev-only helpers (full-state inspection for the dev panel). NEVER enabled in the host build. */
  dev?: boolean;
  /** Port phones should use in join URLs (differs from `port` in dev, where Vite serves the UI). */
  publicPort?: number;
  /** Overrides LAN detection for join URLs, e.g. http://192.168.1.20:5170 */
  publicBaseUrl?: string;
  deps?: RoomDeps;
  /** Most tables open at once (default MAX_ROOMS). */
  maxRooms?: number;
}

export interface AvalonServer {
  http: HttpServer;
  io: AvalonIo;
  rooms: RoomManager;
  listen(): Promise<number>;
  close(): Promise<void>;
  joinBaseUrl(): string;
}

function json(res: ServerResponse, status: number, body: unknown): void {
  res.writeHead(status, { 'content-type': 'application/json', 'cache-control': 'no-store' });
  res.end(JSON.stringify(body));
}

export function createAvalonServer(opts: ServerOptions): AvalonServer {
  const rooms = new RoomManager(
    new SnapshotStore(opts.dataDir),
    opts.deps ?? cryptoDeps,
    opts.maxRooms,
  );
  let boundPort = opts.port;

  const joinBaseUrl = () => opts.publicBaseUrl ?? baseUrls(opts.publicPort ?? boundPort)[0]!;

  async function handleApi(req: IncomingMessage, res: ServerResponse, path: string): Promise<void> {
    if (path === '/api/health')
      return json(res, 200, { ok: true, version: VERSION } satisfies Health);
    if (path === '/api/lan') {
      const port = opts.publicPort ?? boundPort;
      return json(res, 200, {
        port,
        urls: opts.publicBaseUrl ? [opts.publicBaseUrl] : baseUrls(port),
      } satisfies LanInfo);
    }
    let m = /^\/api\/rooms\/([A-Za-z]{4})$/.exec(path);
    if (m) {
      const code = m[1]!.toUpperCase();
      const room = rooms.get(code);
      const body: RoomSummary = room
        ? room.summary()
        : { exists: false, roomCode: code, status: null, playerCount: 0 };
      return json(res, room ? 200 : 404, body);
    }
    if (path === '/api/qr.svg') {
      const svg = await qrSvg(joinBaseUrl());
      res.writeHead(200, { 'content-type': 'image/svg+xml', 'cache-control': 'no-store' });
      res.end(svg);
      return;
    }
    if (opts.dev) {
      m = /^\/api\/dev\/rooms\/([A-Za-z]{4})\/state$/.exec(path);
      if (m) {
        // Loopback only: never expose full state to phones on the LAN, even in dev.
        const ip = req.socket.remoteAddress ?? '';
        if (!['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(ip)) {
          return json(res, 403, { error: 'LOOPBACK_ONLY' });
        }
        const room = rooms.get(m[1]!);
        return room
          ? json(res, 200, room.toDevSnapshot())
          : json(res, 404, { error: 'ROOM_NOT_FOUND' });
      }
    }
    return json(res, 404, { error: 'NOT_FOUND' });
  }

  const http = createServer((req, res) => {
    const path = new URL(req.url ?? '/', 'http://x').pathname;
    if (path.startsWith('/api/')) {
      handleApi(req, res, path).catch((e: unknown) => {
        console.error('[avalon] http error', e);
        if (!res.headersSent) json(res, 500, { error: 'INTERNAL' });
      });
      return;
    }
    serveStatic(req, res, opts.publicDir);
  });

  const io: AvalonIo = new Server(http, { serveClient: false, maxHttpBufferSize: 64 * 1024 });
  attachSocketHandlers(io, rooms, {
    baseUrl: joinBaseUrl,
  });

  return {
    http,
    io,
    rooms,
    joinBaseUrl,
    listen: () =>
      new Promise((resolve, reject) => {
        http.once('error', reject);
        http.listen(opts.port, opts.host ?? '0.0.0.0', () => {
          boundPort = (http.address() as AddressInfo).port;
          resolve(boundPort);
        });
      }),
    close: () =>
      new Promise((resolve) => {
        void io.close(() => resolve());
      }),
  };
}
