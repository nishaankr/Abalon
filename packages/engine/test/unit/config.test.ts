import { describe, expect, it } from 'vitest';
import {
  buildDeck,
  createGame,
  failsRequired,
  normalizeRoles,
  questSize,
  rngFromUint32,
  seededRng,
  shuffle,
  sideOf,
  TEAM_SPLIT,
  toggleRole,
  validateSetup,
  type SpecialRole,
} from '../../src';
import { makeConfig } from '../helpers/fixtures';

const players = (n: number) => makeConfig(n).players;

describe('tables (PLAN §5.1, §5.2)', () => {
  it('team split', () => {
    expect([5, 6, 7, 8, 9, 10].map((n) => TEAM_SPLIT[n])).toEqual([
      { good: 3, evil: 2 },
      { good: 4, evil: 2 },
      { good: 4, evil: 3 },
      { good: 5, evil: 3 },
      { good: 6, evil: 3 },
      { good: 6, evil: 4 },
    ]);
  });
  it('quest sizes', () => {
    const row = (n: number) => [0, 1, 2, 3, 4].map((q) => questSize(n, q));
    expect(row(5)).toEqual([2, 3, 2, 3, 3]);
    expect(row(6)).toEqual([2, 3, 4, 3, 4]);
    expect(row(7)).toEqual([2, 3, 3, 4, 4]);
    for (const n of [8, 9, 10]) expect(row(n)).toEqual([3, 4, 4, 5, 5]);
    expect(() => questSize(4, 0)).toThrow(RangeError);
  });
  it('Q4 needs two fails with 7+', () => {
    for (const n of [5, 6]) expect([0, 1, 2, 3, 4].map((q) => failsRequired(n, q))).toEqual([1, 1, 1, 1, 1]);
    for (const n of [7, 8, 9, 10]) expect([0, 1, 2, 3, 4].map((q) => failsRequired(n, q))).toEqual([1, 1, 1, 2, 1]);
  });
});

describe('roles', () => {
  it('sides', () => {
    expect(['merlin', 'percival', 'loyal'].map((r) => sideOf(r as SpecialRole))).toEqual(['good', 'good', 'good']);
    expect(['assassin', 'morgana', 'mordred', 'oberon', 'minion'].every((r) => sideOf(r as SpecialRole) === 'evil')).toBe(true);
  });
  it('Merlin and Assassin are coupled', () => {
    expect(normalizeRoles(['merlin'])).toEqual(['merlin', 'assassin']);
    expect(normalizeRoles(['assassin'])).toEqual(['merlin', 'assassin']);
    expect(normalizeRoles(['oberon', 'percival'])).toEqual(['percival', 'oberon']);
    expect(toggleRole([], 'merlin', true)).toEqual(['merlin', 'assassin']);
    expect(toggleRole(['merlin', 'assassin', 'morgana'], 'assassin', false)).toEqual(['morgana']);
    expect(toggleRole(['merlin', 'assassin'], 'percival', true)).toEqual(['merlin', 'percival', 'assassin']);
    expect(toggleRole(['merlin', 'assassin', 'oberon'], 'oberon', false)).toEqual(['merlin', 'assassin']);
  });
  it('builds a deck with fillers', () => {
    expect(buildDeck(5, ['merlin'])).toEqual(['merlin', 'loyal', 'loyal', 'assassin', 'minion']);
    expect(buildDeck(10, []).filter((r) => r === 'minion')).toHaveLength(4);
    expect(buildDeck(3, [])).toEqual([]);
  });
});

describe('validateSetup (PLAN §5.4)', () => {
  const v = (n: number, roles: SpecialRole[], lady = false) =>
    validateSetup({ players: players(n), roles, ladyOfTheLake: lady });
  const codes = (xs: { code: string }[]) => xs.map((x) => x.code);

  it('accepts 5–10 players and rejects others', () => {
    for (const n of [5, 6, 7, 8, 9, 10]) expect(v(n, []).ok).toBe(true);
    expect(codes(v(4, []).errors)).toContain('PLAYER_COUNT');
    expect(v(4, []).deck).toEqual([]);
    expect(codes(validateSetup({ players: makeConfig(10).players.concat({ id: 'x', name: 'X' }), roles: [], ladyOfTheLake: false }).errors)).toContain('PLAYER_COUNT');
  });
  it('rejects too many evil specials', () => {
    expect(codes(v(5, ['merlin', 'morgana', 'mordred']).errors)).toContain('TOO_MANY_EVIL_ROLES');
    expect(v(7, ['merlin', 'morgana', 'mordred']).ok).toBe(true);
    expect(codes(v(9, ['merlin', 'morgana', 'mordred', 'oberon']).errors)).toContain('TOO_MANY_EVIL_ROLES');
    expect(v(10, ['merlin', 'morgana', 'mordred', 'oberon']).ok).toBe(true);
  });
  it('blocks Percival without Merlin', () => {
    expect(codes(v(5, ['percival']).errors)).toEqual(['PERCIVAL_WITHOUT_MERLIN']);
  });
  it('warns: Morgana without Percival, Mordred without Merlin, Lady <7, coupling', () => {
    expect(codes(v(7, ['merlin', 'assassin', 'morgana']).warnings)).toEqual(['MORGANA_WITHOUT_PERCIVAL']);
    expect(codes(v(7, ['mordred']).warnings)).toEqual(['MORDRED_WITHOUT_MERLIN']);
    expect(codes(v(5, [], true).warnings)).toEqual(['LADY_RECOMMENDED_7_PLUS']);
    expect(v(7, [], true).warnings).toEqual([]);
    const coupled = v(5, ['merlin']);
    expect(codes(coupled.warnings)).toEqual(['MERLIN_ASSASSIN_COUPLED']);
    expect(coupled.roles).toEqual(['merlin', 'assassin']);
    expect(coupled.ok).toBe(true);
  });
  it('rejects empty/duplicate names, duplicate ids and roles', () => {
    const p = players(5);
    expect(codes(validateSetup({ players: [...p.slice(0, 4), { id: 'z', name: '  ' }], roles: [], ladyOfTheLake: false }).errors)).toContain('EMPTY_NAME');
    expect(codes(validateSetup({ players: [...p.slice(0, 4), { id: 'z', name: 'ann' }], roles: [], ladyOfTheLake: false }).errors)).toContain('DUPLICATE_NAME');
    expect(codes(validateSetup({ players: [...p.slice(0, 4), { id: 'p0', name: 'Zed' }], roles: [], ladyOfTheLake: false }).errors)).toContain('DUPLICATE_ID');
    expect(codes(v(5, ['oberon', 'oberon']).errors)).toContain('DUPLICATE_ROLE');
    expect(codes(validateSetup({ players: [...p.slice(0, 4), { id: '__host__', name: 'Zed' }], roles: [], ladyOfTheLake: false }).errors)).toContain('RESERVED_ID');
  });
});

describe('createGame', () => {
  it('rejects invalid config', () => {
    const r = createGame(makeConfig(4), seededRng(1));
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error.code).toBe('INVALID_CONFIG');
  });
  it('deals the deck exactly, starts at NIGHT, places Lady right of leader', () => {
    for (let seed = 0; seed < 50; seed++) {
      const r = createGame(makeConfig(8, ['merlin', 'percival', 'morgana'], { ladyOfTheLake: true }), seededRng(seed));
      expect(r.ok).toBe(true);
      if (!r.ok) return;
      const s = r.value;
      expect(s.phase).toBe('NIGHT');
      expect(s.players.map((p) => p.role).sort()).toEqual(buildDeck(8, ['merlin', 'percival', 'assassin', 'morgana']).sort());
      expect(s.lady!.holderId).toBe(s.players[(s.leaderIndex + 7) % 8]!.id);
      expect(s.config.roles).toEqual(['merlin', 'percival', 'assassin', 'morgana']);
    }
  });
  it('is deterministic per seed and varies across seeds', () => {
    const deal = (seed: number) => {
      const r = createGame(makeConfig(10, ['merlin']), seededRng(seed));
      return r.ok ? r.value.players.map((p) => p.role).join() + r.value.leaderIndex : '';
    };
    expect(deal(7)).toBe(deal(7));
    expect(new Set([1, 2, 3, 4, 5, 6, 7, 8].map(deal)).size).toBeGreaterThan(1);
  });
  it('trims names', () => {
    const c = makeConfig(5);
    c.players[0]!.name = '  Ann  ';
    const r = createGame(c, seededRng(1));
    expect(r.ok && r.value.players[0]!.name).toBe('Ann');
  });
});

describe('rng', () => {
  it('seeded rng stays in range', () => {
    const r = seededRng(42);
    for (let i = 0; i < 1000; i++) {
      const x = r.nextInt(7);
      expect(x).toBeGreaterThanOrEqual(0);
      expect(x).toBeLessThan(7);
    }
  });
  it('rngFromUint32 rejection-samples and validates', () => {
    const seq = [0xffffffff, 5, 6];
    let i = 0;
    const r = rngFromUint32(() => seq[i++]!);
    expect(r.nextInt(3)).toBe(2); // 0xffffffff rejected (>= limit), 5 % 3 = 2
    expect(() => r.nextInt(0)).toThrow(RangeError);
  });
  it('shuffle is a permutation and does not mutate', () => {
    const xs = [1, 2, 3, 4, 5, 6];
    const out = shuffle(seededRng(3), xs);
    expect(out.slice().sort()).toEqual(xs);
    expect(xs).toEqual([1, 2, 3, 4, 5, 6]);
  });
});
