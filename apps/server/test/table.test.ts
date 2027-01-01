import { seededRng } from '@avalon/engine';
import type { TerminalState } from '@avalon/protocol';
import { afterEach, describe, expect, it } from 'vitest';
import type { AvalonServer } from '../src/app';
import { concretize } from '../../../packages/engine/test/helpers/bot';
import { call, connect, expectOk, startServer, waitFor, type Client } from './helpers';

let server: AvalonServer | null = null;
let clients: Client[] = [];
afterEach(async () => {
  clients.forEach((c) => c.close());
  clients = [];
  await server?.close();
  server = null;
});

type TClient = Client & { terminal: TerminalState | null; terminalLog: TerminalState[] };

async function setup(n = 5) {
  const s = await startServer();
  server = s.server;
  const laptop = await connect(s.url);
  clients.push(laptop);
  const { roomCode } = expectOk(await call(laptop, 'room:create', {}));
  for (const name of ['Priya', 'Rahul', 'Sam', 'Tara', 'Uma', 'Vik', 'Wen'].slice(0, n)) {
    expectOk(await call(laptop, 'lobby:addPlayer', { name }));
  }
  const room = s.server.rooms.get(roomCode)!;
  const phone = (await connect(s.url)) as TClient;
  clients.push(phone);
  phone.terminal = null;
  phone.terminalLog = [];
  phone.on('state:terminal', (t) => {
    phone.terminalLog.push(t);
    if (!phone.terminal || t.revision >= phone.terminal.revision) phone.terminal = t;
  });
  return { ...s, laptop, phone, roomCode, room };
}

describe('table mode (laptop + shared secret phone)', () => {
  it('lobby: host adds players, strangers are refused, pairing needs the token', async () => {
    const { laptop, phone, roomCode, room, url } = await setup(5);
    await waitFor(() => laptop.host?.lobby.players.length === 5);
    expect(await call(laptop, 'lobby:addPlayer', { name: 'priya' })).toMatchObject({
      ok: false,
      error: { code: 'NAME_TAKEN' },
    });
    const id = laptop.host!.lobby.players[0]!.id;
    expectOk(await call(laptop, 'lobby:renamePlayer', { playerId: id, name: 'Priyanka' }));
    const stranger = await connect(url);
    clients.push(stranger);
    // A device that is neither the laptop nor the paired phone can do nothing and hears nothing.
    expect(await call(stranger, 'lobby:addPlayer', { name: 'X' })).toMatchObject({
      ok: false,
      error: { code: 'NOT_AUTHORIZED' },
    });
    expect(stranger.received).toEqual([]);
    expect(
      await call(phone, 'terminal:pair', { roomCode, terminalToken: 'z'.repeat(24) }),
    ).toMatchObject({ ok: false, error: { code: 'NOT_AUTHORIZED' } });
    expect(await call(phone, 'terminal:unlock', {})).toMatchObject({
      ok: false,
      error: { code: 'NOT_AUTHORIZED' },
    });
    const pairUrl = laptop.host!.table!.pairUrl;
    expect(pairUrl).toBe(`http://lan.test:5170/secret/${roomCode}#${room.terminalToken}`);
    expectOk(
      await call(phone, 'terminal:pair', { roomCode, terminalToken: pairUrl.split('#')[1]! }),
    );
    await waitFor(() => laptop.host!.table!.terminalConnected);
    expect(phone.terminal!.status).toBe('lobby');
    // Laptop cannot act for players in secret ways.
    expect(
      await call(laptop, 'host:actAs', { playerId: id, action: { type: 'ACK_ROLE' } }),
    ).toMatchObject({ ok: false, error: { code: 'NOT_AUTHORIZED' } });
  });

  for (const seed of [1, 2, 3, 4]) {
    it(`plays a full game (seed ${seed}); the phone only ever sees the unlocked holder's view`, async () => {
      const n = 5 + seed;
      const { laptop, phone, roomCode, room } = await setup(Math.min(n, 7));
      expectOk(
        await call(laptop, 'lobby:updateConfig', {
          roles: ['merlin', 'percival', 'morgana'],
          ladyOfTheLake: true,
          narrationMode: 'classic',
        }),
      );
      const token = laptop.host ? room.terminalToken! : room.terminalToken!;
      expectOk(await call(phone, 'terminal:pair', { roomCode, terminalToken: token }));
      expectOk(await call(laptop, 'lobby:start', {}));
      const rng = seededRng(seed);
      const settled = () =>
        waitFor(
          () =>
            phone.terminal?.revision === room.revision &&
            laptop.host?.lobby.revision === room.revision,
        );

      for (let step = 0; step < 3000; step++) {
        await settled();
        const g = room.game!;
        if (g.phase === 'GAME_OVER') break;
        const h = phone.terminal!.handoff;
        expect(laptop.host!.table!.handoff?.task ?? null).toBe(h?.task ?? null);
        if (h) {
          if (h.task === 'assassin') {
            expect(h.holderName).toBeNull();
            expect(laptop.host!.table!.handoff!.holderId).toBeNull();
          }
          if (!h.unlocked) {
            expect(phone.terminal!.view).toBeNull();
            // Trying to act before unlocking fails.
            expect(
              await call(phone, 'terminal:act', { action: { type: 'ACK_ROLE' } }),
            ).toMatchObject({ ok: false });
            expectOk(await call(phone, 'terminal:unlock', {}));
            continue;
          }
          if (h.task === 'lady-result') {
            expect(phone.terminal!.view!.you.ladyResults.length).toBeGreaterThan(0);
            expectOk(await call(phone, 'terminal:done', {}));
            continue;
          }
          const la = phone.terminal!.legal.find((l) => l.type !== 'HOST_ADVANCE')!;
          if (h.task === 'night') {
            expect(phone.terminal!.view!.you.knowledge).toBeNull(); // classic night: role only
            expect(
              await call(phone, 'terminal:act', { action: { type: 'CAST_VOTE', approve: true } }),
            ).toMatchObject({ ok: false, error: { code: 'NOT_AUTHORIZED' } });
          }
          expectOk(await call(phone, 'terminal:act', { action: concretize(rng, la) }));
          continue;
        }
        // Public step: the laptop drives it.
        if (g.phase === 'TEAM_PROPOSAL') {
          const leader = g.players[g.leaderIndex]!.id;
          const size = g.quests[g.round]!.size;
          const ids = g.players
            .map((p) => p.id)
            .sort(() => rng.nextInt(3) - 1)
            .slice(0, size);
          expectOk(
            await call(laptop, 'host:actAs', {
              playerId: leader,
              action: { type: 'PROPOSE_TEAM', playerIds: ids },
            }),
          );
        } else if (g.phase === 'TEAM_VOTE') {
          const votes = g.players.map((p) => ({ playerId: p.id, approve: rng.nextInt(3) > 0 }));
          expectOk(await call(laptop, 'host:recordVotes', { votes }));
          expect(room.game!.phase).toBe('VOTE_RESULT');
        } else {
          expectOk(await call(laptop, 'host:advance', { from: g.phase }));
        }
      }
      expect(room.game!.phase).toBe('GAME_OVER');

      // Leak checks over everything the phone received.
      for (const t of phone.terminalLog) {
        if (!t.view) continue;
        expect(t.handoff?.unlocked).toBe(true);
        if (t.handoff?.holderId) expect(t.view.you.id).toBe(t.handoff.holderId);
      }
      for (const { event, payload } of laptop.received) {
        if (event !== 'state:host') continue;
        const st = JSON.stringify(payload);
        if (!st.includes('"GAME_OVER"')) expect(st).not.toMatch(/"role":/);
      }
      expectOk(await call(laptop, 'host:endGame', {}));
    });
  }
});
