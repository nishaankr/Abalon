import { describe, expect, it } from 'vitest';
import { nightKnowledge, type Role } from '../../src';
import { gameWithRoles } from '../helpers/fixtures';

/** Seat roles: p0..p(n-1). Returns knowledge as "pX:appearance". */
function sees(roles: Role[], viewerSeat: number): string[] {
  const s = gameWithRoles(roles);
  return nightKnowledge(s.players, `p${viewerSeat}`).map((k) => `${k.playerId}:${k.appearsAs}`);
}

// Full 10-player setup: every special role.
const FULL: Role[] = ['merlin', 'percival', 'loyal', 'loyal', 'loyal', 'loyal', 'assassin', 'morgana', 'mordred', 'oberon'];

describe('night visibility (PLAN §5.3)', () => {
  it('Loyal Servant sees nothing', () => {
    expect(sees(FULL, 2)).toEqual([]);
  });
  it('Merlin sees all evil except Mordred (Oberon visible)', () => {
    expect(sees(FULL, 0)).toEqual(['p6:evil', 'p7:evil', 'p9:evil']);
  });
  it('Percival sees Merlin and Morgana unlabeled', () => {
    expect(sees(FULL, 1)).toEqual(['p0:merlin-or-morgana', 'p7:merlin-or-morgana']);
  });
  it('Percival sees only Merlin when Morgana is absent', () => {
    expect(sees(['merlin', 'percival', 'loyal', 'assassin', 'minion'], 1)).toEqual(['p0:merlin']);
  });
  it('Evil (Assassin, Morgana, Mordred) see other evil except Oberon', () => {
    expect(sees(FULL, 6)).toEqual(['p7:evil', 'p8:evil']);
    expect(sees(FULL, 7)).toEqual(['p6:evil', 'p8:evil']);
    expect(sees(FULL, 8)).toEqual(['p6:evil', 'p7:evil']);
  });
  it('Minion sees other evil except Oberon', () => {
    expect(sees(['merlin', 'loyal', 'loyal', 'loyal', 'loyal', 'loyal', 'assassin', 'minion', 'minion', 'oberon'], 7)).toEqual([
      'p6:evil',
      'p8:evil',
    ]);
  });
  it('Oberon sees nobody', () => {
    expect(sees(FULL, 9)).toEqual([]);
  });
  it('unknown viewer sees nothing', () => {
    const s = gameWithRoles(FULL);
    expect(nightKnowledge(s.players, 'nobody')).toEqual([]);
  });
});
