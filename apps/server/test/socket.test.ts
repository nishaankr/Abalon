import { afterEach, describe, expect, it } from 'vitest';
import type { AvalonServer } from '../src/app';
import { RoomManager } from '../src/rooms';
import { SnapshotStore } from '../src/snapshot';
import {
  call,
  connect,
  expectOk,
  rawCall,
  settle,
  startServer,
  tempDir,
  waitFor,
  type Client,
} from './helpers';

let server: AvalonServer | null = null;
let clients: Client[] = [];
afterEach(async () => {
  clients.forEach((c) => c.close());
  clients = [];
  await server?.close();
  server = null;
});

async function client(url: string): Promise<Client> {
  const c = await connect(url);
  clients.push(c);
  return c;
}

const NAMES = ['Priya', 'Rahul', 'Sam', 'Tara', 'Uma', 'Vik', 'Wen', 'Xan', 'Yas', 'Zoe'];

async function lobby(n = 5, dataDir: string | null = null) {
  const s = await startServer(dataDir);
  server = s.server;
  const host = await client(s.url);
  const created = expectOk(await call(host, 'room:create', {}));
  const ids: string[] = [];
  for (const name of NAMES.slice(0, n))
    ids.push(expectOk(await call(host, 'lobby:addPlayer', { name })).playerId);
  await settle(s.server, created.roomCode, [host]);
  return { ...s, host, ids, room: s.server.rooms.get(created.roomCode)!, ...created };
}
type Ctx = Awaited<ReturnType<typeof lobby>>;

/** Starts, deals through the secret phone, and proposes the first team. */
async function toVote(ctx: Ctx) {
  const { host, room, url, roomCode } = ctx;
  expectOk(await call(host, 'lobby:start', {}));
  const phone = await client(url);
  expectOk(await call(phone, 'terminal:pair', { roomCode, terminalToken: room.terminalToken }));
  for (let i = 0; i < room.seats.length; i++) {
    expectOk(await call(phone, 'terminal:unlock', {}));
    expectOk(await call(phone, 'terminal:act', { action: { type: 'ACK_ROLE' } }));
  }
  expectOk(await call(host, 'host:advance', { from: 'NIGHT' }));
  const g = room.game!;
  const team = g.players.slice(0, g.quests[0]!.size).map((p) => p.id);
  const playerId = g.players[g.leaderIndex]!.id;
  expectOk(
    await call(host, 'host:actAs', { playerId, action: { type: 'PROPOSE_TEAM', playerIds: team } }),
  );
  return phone;
}

describe('lobby', () => {
  it('config, reorder, kick, start; bad payloads and strangers are refused', async () => {
    const { server: srv, url, host, ids, roomCode } = await lobby(5);
    expect(host.host!.lobby.players.map((p) => p.name)).toEqual(NAMES.slice(0, 5));

    const extra = await client(url);
    expect(await rawCall(host, 'lobby:addPlayer', { name: 42 })).toMatchObject({
      ok: false,
      error: { code: 'BAD_PAYLOAD' },
    });
    expect(await rawCall(host, 'lobby:addPlayer', null)).toMatchObject({
      ok: false,
      error: { code: 'BAD_PAYLOAD' },
    });
    expect(await rawCall(host, 'lobby:start', { force: true })).toMatchObject({
      ok: false,
      error: { code: 'BAD_PAYLOAD' },
    });
    expect(await call(extra, 'host:attach', { roomCode, hostToken: 'x'.repeat(20) })).toMatchObject(
      { ok: false, error: { code: 'NOT_AUTHORIZED' } },
    );
    expect(
      await call(extra, 'host:attach', { roomCode: 'ZZZZ', hostToken: 'x'.repeat(20) }),
    ).toMatchObject({ ok: false, error: { code: 'ROOM_NOT_FOUND' } });
    for (const [ev, payload] of [
      ['lobby:start', {}],
      ['lobby:kick', { playerId: ids[1]! }],
      ['lobby:updateConfig', { ladyOfTheLake: true }],
      ['lobby:reorderSeats', { playerIds: [] }],
      ['host:advance', {}],
      ['host:recordVotes', { votes: [{ playerId: ids[0]!, approve: true }] }],
      ['host:endGame', {}],
      ['host:closeRoom', {}],
      ['terminal:act', { action: { type: 'ACK_ROLE' } }],
    ] as const) {
      expect(await call(extra, ev, payload)).toMatchObject({
        ok: false,
        error: { code: 'NOT_AUTHORIZED' },
      });
    }
    expect(extra.received).toEqual([]);

    // Config with live validation
    expectOk(
      await call(host, 'lobby:updateConfig', {
        roles: ['merlin', 'percival', 'morgana', 'mordred'],
      }),
    );
    await settle(srv, roomCode, [host]);
    expect(host.host!.lobby.validation.errors.map((e) => e.code)).toEqual(['TOO_MANY_EVIL_ROLES']);
    expect(host.host!.lobby.config.roles).toEqual([
      'merlin',
      'percival',
      'assassin',
      'morgana',
      'mordred',
    ]);
    expect(host.host!.lobby.canStart).toBe(false);
    expect(await call(host, 'lobby:start', {})).toMatchObject({
      ok: false,
      error: { code: 'INVALID_SETUP' },
    });
    expectOk(await call(host, 'lobby:updateConfig', { roles: ['merlin', 'percival', 'morgana'] }));

    expect(await call(host, 'lobby:reorderSeats', { playerIds: ids.slice(1) })).toMatchObject({
      ok: false,
      error: { code: 'INVALID_SEATS' },
    });
    expectOk(await call(host, 'lobby:reorderSeats', { playerIds: [...ids].reverse() }));
    await settle(srv, roomCode, [host]);
    expect(host.host!.lobby.players.map((p) => p.name)).toEqual(NAMES.slice(0, 5).reverse());

    expect(await call(host, 'lobby:kick', { playerId: 'ghost' })).toMatchObject({
      ok: false,
      error: { code: 'NOT_IN_ROOM' },
    });
    expectOk(await call(host, 'lobby:kick', { playerId: ids[4]! }));
    expect(await call(host, 'lobby:start', {})).toMatchObject({
      ok: false,
      error: { code: 'INVALID_SETUP' },
    });
  });

  it('caps the table at 10 and locks the lobby during a game', async () => {
    const { host, ids } = await lobby(10);
    expect(await call(host, 'lobby:addPlayer', { name: 'Late' })).toMatchObject({
      ok: false,
      error: { code: 'ROOM_FULL' },
    });
    expectOk(await call(host, 'lobby:start', {}));
    for (const [ev, payload] of [
      ['lobby:addPlayer', { name: 'Late' }],
      ['lobby:kick', { playerId: ids[0]! }],
      ['lobby:renamePlayer', { playerId: ids[0]!, name: 'New' }],
      ['lobby:updateConfig', { ladyOfTheLake: true }],
      ['lobby:start', {}],
    ] as const) {
      expect(await call(host, ev, payload)).toMatchObject({
        ok: false,
        error: { code: 'GAME_IN_PROGRESS' },
      });
    }
    expectOk(await call(host, 'host:endGame', {}));
    expect(await call(host, 'host:endGame', {})).toMatchObject({
      ok: false,
      error: { code: 'NO_GAME' },
    });
  });
});

describe('recording the thumbs vote', () => {
  it('is all or nothing, counts every player once, and only during a vote', async () => {
    const ctx = await lobby(5);
    const { host, ids, room } = ctx;
    const votes = (against: number) =>
      ids.map((playerId, i) => ({ playerId, approve: i >= against }));
    expect(await call(host, 'host:recordVotes', { votes: votes(0) })).toMatchObject({
      ok: false,
      error: { code: 'NO_GAME' },
    });
    await toVote(ctx);

    for (const bad of [votes(0).slice(1), [...votes(0).slice(1), votes(0)[1]!]]) {
      expect(await call(host, 'host:recordVotes', { votes: bad })).toMatchObject({
        ok: false,
        error: { code: 'INVALID_SEATS' },
      });
    }
    const ghost = [...votes(0).slice(0, 4), { playerId: 'ghost', approve: true }];
    expect(await call(host, 'host:recordVotes', { votes: ghost })).toMatchObject({ ok: false });
    expect(room.game!.votes).toEqual({}); // nothing half-recorded
    expect(
      await call(host, 'host:actAs', {
        playerId: ids[0]!,
        action: { type: 'CAST_VOTE', approve: true },
      }),
    ).toMatchObject({ ok: false, error: { code: 'NOT_AUTHORIZED' } });

    expectOk(await call(host, 'host:recordVotes', { votes: votes(3) }));
    expect(room.game).toMatchObject({ phase: 'VOTE_RESULT', rejectCount: 1 });
    // A double tap changes nothing.
    expect(await call(host, 'host:recordVotes', { votes: votes(0) })).toMatchObject({
      ok: false,
      error: { code: 'WRONG_PHASE' },
    });
    expectOk(await call(host, 'host:advance', { from: 'VOTE_RESULT' }));
    expect(await call(host, 'host:advance', { from: 'VOTE_RESULT' })).toMatchObject({
      ok: false,
      error: { code: 'STALE_ADVANCE' },
    });
    expect(room.game!.phase).toBe('TEAM_PROPOSAL');
  });

  it('finishes a vote that an older version left half-recorded', async () => {
    const ctx = await lobby(5);
    await toVote(ctx);
    const { host, ids, room } = ctx;
    room.game = { ...room.game!, votes: { [ids[0]!]: false } };
    expectOk(
      await call(host, 'host:recordVotes', {
        votes: ids.map((playerId) => ({ playerId, approve: true })),
      }),
    );
    expect(room.game!.phase).toBe('VOTE_RESULT');
    expect(room.game!.votes[ids[0]!]).toBe(false);
  });
});

describe('snapshots', () => {
  it('survive a restart; laptop and phone re-attach; closing deletes them', async () => {
    const dir = tempDir();
    const ctx = await lobby(5, dir);
    const { roomCode, hostToken } = ctx;
    await toVote(ctx);
    const before = ctx.room.toSnapshot();
    clients.forEach((c) => c.close());
    clients = [];
    await ctx.server.close();

    const s2 = await startServer(dir);
    server = s2.server;
    const restored = s2.server.rooms.get(roomCode)!;
    expect(restored.game).toEqual(before.game);
    // Revision jumps ahead so clients that saw unpersisted presence bumps don't drop pushes.
    expect(restored.revision).toBeGreaterThan(before.revision + 999_999);
    const board = await client(s2.url);
    expectOk(await call(board, 'host:attach', { roomCode, hostToken }));
    await waitFor(() => board.host?.game?.view.phase === 'TEAM_VOTE');
    const phone = await client(s2.url);
    expectOk(await call(phone, 'terminal:pair', { roomCode, terminalToken: before.terminalToken }));
    await waitFor(() => board.host!.table.terminalConnected);

    expectOk(await call(board, 'host:closeRoom', {}));
    await waitFor(() => phone.received.some((r) => r.event === 'room:closed'));
    expect(new RoomManager(new SnapshotStore(dir)).all()).toHaveLength(0);
  });

  it('ignores rooms saved by the retired separate-phones mode', async () => {
    const dir = tempDir();
    const { room } = await lobby(5, dir);
    const { terminalToken: _t, ...old } = room.toSnapshot();
    new SnapshotStore(dir).save({ ...old, mode: 'devices', terminalToken: null } as never);
    expect(new RoomManager(new SnapshotStore(dir)).all()).toHaveLength(0);
  });
});
