/**
 * Property tests (PLAN §9): termination, no hidden-info leaks, Good never fails.
 * The leak test is a permanent gate.
 */
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import {
  createGame,
  getPlayerView,
  getPublicView,
  nightKnowledge,
  seededRng,
  sideOf,
  type GameState,
  type PlayerId,
  type SpecialRole,
} from '../src';
import { playRandom } from './helpers/bot';
import { makeConfig } from './helpers/fixtures';

const ALL: SpecialRole[] = ['merlin', 'percival', 'morgana', 'mordred', 'oberon'];

const arbGame = fc
  .record({
    n: fc.integer({ min: 5, max: 10 }),
    roles: fc.subarray(ALL),
    lady: fc.boolean(),
    classic: fc.boolean(),
    seed: fc.integer(),
  })
  .map(({ n, roles, lady, classic, seed }) => {
    // Drop roles until the setup is valid for n.
    let rs = roles.slice();
    if (rs.includes('percival') && !rs.includes('merlin')) rs = rs.filter((r) => r !== 'percival');
    const evilSlots = n >= 10 ? 4 : n >= 7 ? 3 : 2;
    const evil = () => rs.filter((r) => r !== 'merlin' && r !== 'percival').length + (rs.includes('merlin') ? 1 : 0);
    while (evil() > evilSlots) rs.pop();
    if (rs.includes('percival') && !rs.includes('merlin')) rs = rs.filter((r) => r !== 'percival');
    const r = createGame(makeConfig(n, rs, { ladyOfTheLake: lady, narrationMode: classic ? 'classic' : 'app' }), seededRng(seed));
    if (!r.ok) throw new Error(r.error.message);
    return { state: r.value, seed };
  });

/** Walks a view and asserts no `role` key appears outside `you.role` before GAME_OVER. */
function assertNoRoleKeys(view: unknown, path = ''): void {
  if (Array.isArray(view)) return view.forEach((v, i) => assertNoRoleKeys(v, `${path}[${i}]`));
  if (view && typeof view === 'object') {
    for (const [k, v] of Object.entries(view)) {
      const p = `${path}.${k}`;
      if (k === 'role' && p !== '.you.role') throw new Error(`role leaked at ${p}`);
      if (k === 'result' && p.startsWith('.lady')) throw new Error(`lady result leaked at ${p}`);
      if (k === 'questCards' || k === 'votes' && p !== '.voteReveal.votes' && !p.startsWith('.timeline')) {
        throw new Error(`secret map leaked at ${p}`);
      }
      assertNoRoleKeys(v, p);
    }
  }
}

/** Mutations of secrets a viewer must not be able to observe. Each returns a modified copy. */
function secretMutations(s: GameState, viewer: PlayerId): GameState[] {
  const out: GameState[] = [];
  const copy = (): GameState => JSON.parse(JSON.stringify(s)) as GameState;
  if (s.phase === 'GAME_OVER') return out;
  const knowledge = new Map(nightKnowledge(s.players, viewer).map((k) => [k.playerId, k.appearsAs]));
  const examined = new Set((s.lady?.examinations ?? []).filter((e) => e.examinerId === viewer).map((e) => e.targetId));
  const others = s.players.filter((p) => p.id !== viewer && !examined.has(p.id));

  // 1. Swap roles of two others that look identical to the viewer.
  for (let i = 0; i < others.length; i++) {
    for (let j = i + 1; j < others.length; j++) {
      const a = others[i]!;
      const b = others[j]!;
      if (a.role === b.role || knowledge.get(a.id) !== knowledge.get(b.id)) continue;
      // Avoid changing the viewer's own legal actions (e.g. assassin identity is fine: viewer≠assassin).
      const t = copy();
      t.players.find((p) => p.id === a.id)!.role = b.role;
      t.players.find((p) => p.id === b.id)!.role = a.role;
      // Swapping a good card-player with evil would make a recorded Fail impossible — fine, cards are by id.
      out.push(t);
    }
  }
  // 2. Flip another player's in-progress vote.
  if (s.phase === 'TEAM_VOTE') {
    for (const id of Object.keys(s.votes)) {
      if (id === viewer) continue;
      const t = copy();
      t.votes[id] = !t.votes[id];
      out.push(t);
    }
  }
  // 3. Permute in-progress quest cards among other players.
  if (s.phase === 'QUEST') {
    const ids = Object.keys(s.questCards).filter((id) => id !== viewer);
    if (ids.length >= 2) {
      const t = copy();
      const vals = ids.map((id) => t.questCards[id]!);
      ids.forEach((id, k) => (t.questCards[id] = vals[(k + 1) % vals.length]!));
      out.push(t);
    }
  }
  // 4. Flip results of Lady examinations made by others.
  s.lady?.examinations.forEach((e, k) => {
    if (e.examinerId === viewer) return;
    const t = copy();
    t.lady!.examinations[k]!.result = e.result === 'good' ? 'evil' : 'good';
    out.push(t);
  });
  return out;
}

describe('properties', () => {
  it('random legal games always terminate; Good never records a Fail; quests/score consistent', () => {
    fc.assert(
      fc.property(arbGame, ({ state, seed }) => {
        const { final } = playRandom(state, seededRng(seed ^ 0x9e3779b9), (step) => {
          if (step.action.type === 'PLAY_QUEST_CARD' && !step.action.success) {
            const p = step.before.players.find((x) => x.id === step.actor)!;
            expect(sideOf(p.role)).toBe('evil');
          }
        });
        expect(final.phase).toBe('GAME_OVER');
        expect(final.winner).not.toBeNull();
        const fails = final.quests.filter((q) => q.status === 'fail').length;
        const succ = final.quests.filter((q) => q.status === 'success').length;
        expect(fails <= 3 && succ <= 3).toBe(true);
      }),
      { numRuns: 300 },
    );
  });

  it('LEAK TEST: no player view or public view reveals secrets it should not', () => {
    fc.assert(
      fc.property(arbGame, ({ state, seed }) => {
        let checked = 0;
        playRandom(state, seededRng(seed ^ 0x51ed), ({ after }) => {
          if (after.phase === 'GAME_OVER') return;
          const pub = JSON.stringify(getPublicView(after));
          assertNoRoleKeys(getPublicView(after));
          for (const p of after.players) {
            const view = getPlayerView(after, p.id);
            assertNoRoleKeys(view);
            const base = JSON.stringify(view);
            for (const mutated of secretMutations(after, p.id)) {
              expect(JSON.stringify(getPlayerView(mutated, p.id))).toBe(base);
              expect(JSON.stringify(getPublicView(mutated))).toBe(pub);
              checked++;
            }
          }
        });
        return checked >= 0;
      }),
      { numRuns: 60 },
    );
  });
});
