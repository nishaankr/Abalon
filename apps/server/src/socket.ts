import {
  C2S,
  Payloads,
  S2C,
  type AckResult,
  type PayloadOf,
  type PayloadSchemas,
  type ServerToClientEvents,
} from '@avalon/protocol';
import type { Server, Socket } from 'socket.io';
import type { Room, RoomResult } from './room';
import type { RoomManager } from './rooms';

/** What a socket is bound to. Identity comes ONLY from here, never from payloads. */
export type Binding =
  | { kind: 'host'; code: string }
  /** The shared secret phone. */
  | { kind: 'terminal'; code: string }
  | null;

interface SocketData {
  binding: Binding;
}

/** Incoming events are untyped on purpose: every payload is parsed with zod before use. */
type UntypedIncoming = Record<string, (payload: unknown, ack: unknown) => void>;
export type AvalonIo = Server<
  UntypedIncoming,
  ServerToClientEvents,
  Record<string, never>,
  SocketData
>;
type AvalonSocket = Socket<
  UntypedIncoming,
  ServerToClientEvents,
  Record<string, never>,
  SocketData
>;

export interface SocketHooks {
  /** Base URL phones should use (for the secret-phone pairing link). */
  baseUrl(): string;
}

type Ack<T> = (res: AckResult<T>) => void;

export function attachSocketHandlers(io: AvalonIo, rooms: RoomManager, hooks: SocketHooks): void {
  const channel = (code: string) => `room:${code}`;

  function socketsIn(code: string): AvalonSocket[] {
    const ids = io.sockets.adapter.rooms.get(channel(code));
    if (!ids) return [];
    return [...ids].map((id) => io.sockets.sockets.get(id)).filter((s) => !!s);
  }

  /** Sends every socket in the room exactly its own view. Never broadcasts full state. */
  function broadcast(room: Room): void {
    const base = hooks.baseUrl();
    for (const s of socketsIn(room.code)) {
      const b = s.data.binding;
      if (b?.kind === 'host') s.emit(S2C.HOST_STATE, room.hostState(base));
      else if (b?.kind === 'terminal') s.emit(S2C.TERMINAL_STATE, room.terminalState());
    }
  }

  function commit<T>(room: Room, r: RoomResult<T>): RoomResult<T> {
    if (r.ok) {
      rooms.persist(room);
      broadcast(room);
    }
    return r;
  }

  function unbind(s: AvalonSocket): void {
    const b = s.data.binding;
    if (!b) return;
    const room = rooms.get(b.code);
    void s.leave(channel(b.code));
    s.data.binding = null;
    if (room) {
      if (b.kind === 'host') room.hostDisconnected();
      else room.terminalDisconnected();
      broadcast(room);
    }
  }

  function bind(s: AvalonSocket, room: Room, binding: NonNullable<Binding>): void {
    unbind(s);
    s.data.binding = binding;
    void s.join(channel(room.code));
    if (binding.kind === 'host') room.hostConnected();
    else room.terminalConnected();
  }

  io.on('connection', (socket: AvalonSocket) => {
    socket.data.binding = null;

    function on<E extends keyof PayloadSchemas, T>(
      event: E,
      handler: (payload: PayloadOf<E>) => RoomResult<T>,
    ): void {
      socket.on(event as string, (payload: unknown, maybeAck: unknown) => {
        const ack: Ack<T> = typeof maybeAck === 'function' ? (maybeAck as Ack<T>) : () => undefined;
        const parsed = Payloads[event].safeParse(payload ?? {});
        if (!parsed.success) {
          const issue = parsed.error.issues[0];
          ack({
            ok: false,
            error: {
              code: 'BAD_PAYLOAD',
              message: issue
                ? `${issue.path.join('.') || 'payload'}: ${issue.message}`
                : 'Invalid payload',
            },
          });
          return;
        }
        try {
          ack(handler(parsed.data as PayloadOf<E>));
        } catch (e) {
          console.error(`[avalon] ${event} failed`, e);
          ack({
            ok: false,
            error: { code: 'INTERNAL', message: 'Something went wrong on the server.' },
          });
        }
      });
    }

    const roomOf = (code: string): RoomResult<Room> => {
      const room = rooms.get(code);
      return room
        ? { ok: true, data: room }
        : { ok: false, error: { code: 'ROOM_NOT_FOUND', message: `No room with code ${code}.` } };
    };

    const hostRoom = (): RoomResult<Room> => {
      const b = socket.data.binding;
      const room = b?.kind === 'host' ? rooms.get(b.code) : undefined;
      return room
        ? { ok: true, data: room }
        : { ok: false, error: { code: 'NOT_AUTHORIZED', message: 'Only the host can do that.' } };
    };

    // ── room & sessions ──

    on(C2S.ROOM_CREATE, () => {
      const room = rooms.create();
      if (!room) {
        return {
          ok: false,
          error: { code: 'ROOM_LIMIT', message: 'Too many rooms on this server.' },
        };
      }
      bind(socket, room, { kind: 'host', code: room.code });
      broadcast(room);
      return { ok: true, data: { roomCode: room.code, hostToken: room.hostToken } };
    });

    on(C2S.HOST_ATTACH, ({ roomCode, hostToken }) => {
      const r = roomOf(roomCode);
      if (!r.ok) return r;
      if (!r.data.checkHostToken(hostToken)) {
        return { ok: false, error: { code: 'NOT_AUTHORIZED', message: 'Wrong host token.' } };
      }
      bind(socket, r.data, { kind: 'host', code: r.data.code });
      broadcast(r.data);
      return { ok: true, data: null };
    });

    // ── lobby (host) ──

    on(C2S.LOBBY_UPDATE_CONFIG, (patch) => {
      const h = hostRoom();
      if (!h.ok) return h;
      return commit(h.data, h.data.updateConfig(patch));
    });

    on(C2S.LOBBY_REORDER_SEATS, ({ playerIds }) => {
      const h = hostRoom();
      if (!h.ok) return h;
      return commit(h.data, h.data.reorderSeats(playerIds));
    });

    on(C2S.LOBBY_KICK, ({ playerId }) => {
      const h = hostRoom();
      if (!h.ok) return h;
      return commit(h.data, h.data.kick(playerId));
    });

    on(C2S.LOBBY_START, () => {
      const h = hostRoom();
      if (!h.ok) return h;
      return commit(h.data, h.data.start());
    });

    // ── game ──

    on(C2S.HOST_ADVANCE, ({ from }) => {
      const h = hostRoom();
      if (!h.ok) return h;
      return commit(h.data, h.data.hostAdvance(from));
    });

    on(C2S.HOST_END_GAME, () => {
      const h = hostRoom();
      if (!h.ok) return h;
      return commit(h.data, h.data.endGame());
    });

    on(C2S.HOST_CLOSE_ROOM, () => {
      const h = hostRoom();
      if (!h.ok) return h;
      const room = h.data;
      for (const s of socketsIn(room.code)) {
        s.emit(S2C.ROOM_CLOSED, {});
        unbind(s);
      }
      rooms.close(room.code);
      return { ok: true, data: null };
    });

    // ── players and the secret phone ──

    on(C2S.LOBBY_ADD_PLAYER, ({ name }) => {
      const h = hostRoom();
      if (!h.ok) return h;
      return commit(h.data, h.data.addPlayer(name));
    });

    on(C2S.LOBBY_RENAME_PLAYER, ({ playerId, name }) => {
      const h = hostRoom();
      if (!h.ok) return h;
      return commit(h.data, h.data.renamePlayer(playerId, name));
    });

    on(C2S.HOST_ACT_AS, ({ playerId, action }) => {
      const h = hostRoom();
      if (!h.ok) return h;
      return commit(h.data, h.data.actAs(playerId, action));
    });

    on(C2S.HOST_RECORD_VOTES, ({ votes }) => {
      const h = hostRoom();
      if (!h.ok) return h;
      return commit(h.data, h.data.recordVotes(votes));
    });

    on(C2S.TERMINAL_PAIR, ({ roomCode, terminalToken }) => {
      const r = roomOf(roomCode);
      if (!r.ok) return r;
      if (!r.data.checkTerminalToken(terminalToken)) {
        return {
          ok: false,
          error: {
            code: 'NOT_AUTHORIZED',
            message: 'This pairing link is not valid. Scan the QR on the laptop again.',
          },
        };
      }
      bind(socket, r.data, { kind: 'terminal', code: r.data.code });
      broadcast(r.data);
      return { ok: true, data: null };
    });

    const terminalRoom = (): RoomResult<Room> => {
      const b = socket.data.binding;
      const room = b?.kind === 'terminal' ? rooms.get(b.code) : undefined;
      return room
        ? { ok: true, data: room }
        : {
            ok: false,
            error: { code: 'NOT_AUTHORIZED', message: 'Pair this phone with the laptop first.' },
          };
    };

    on(C2S.TERMINAL_UNLOCK, () => {
      const t = terminalRoom();
      if (!t.ok) return t;
      return commit(t.data, t.data.terminalUnlock());
    });

    on(C2S.TERMINAL_ACT, ({ action }) => {
      const t = terminalRoom();
      if (!t.ok) return t;
      return commit(t.data, t.data.terminalAct(action));
    });

    on(C2S.TERMINAL_DONE, () => {
      const t = terminalRoom();
      if (!t.ok) return t;
      return commit(t.data, t.data.terminalDone());
    });

    socket.on('disconnect', () => unbind(socket));
  });
}
