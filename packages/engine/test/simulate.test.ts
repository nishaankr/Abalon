/** PLAN §9: 10,000 random-bot games per player count, checking invariants. */
import { describe, expect, it } from 'vitest';
import { createGame, getPlayerView, seededRng, sideOf, type SpecialRole } from '../src';
import { playRandom } from './helpers/bot';
import { makeConfig } from './helpers/fixtures';

const GAMES = Number(process.env.SIM_GAMES ?? 10_000);

const SETUPS: Record<number, SpecialRole[]> = {
  5: ['merlin', 'percival', 'morgana'],
  6: ['merlin', 'percival', 'morgana'],
  7: ['merlin', 'percival', 'morgana', 'oberon'],
  8: ['merlin', 'percival', 'morgana', 'mordred'],
  9: ['merlin', 'percival', 'morgana', 'mordred'],
  10: ['merlin', 'percival', 'morgana', 'mordred', 'oberon'],
};

describe.each([5, 6, 7, 8, 9, 10])('simulation: %i players', (n) => {
  it(`${GAMES} random games keep invariants`, { timeout: 600_000 }, () => {
    const wins = { good: 0, evil: 0 };
    for (let g = 0; g < GAMES; g++) {
      const rng = seededRng(n * 1_000_003 + g);
      const r = createGame(makeConfig(n, SETUPS[n]!, { ladyOfTheLake: g % 2 === 0 }), rng);
      if (!r.ok) throw new Error(r.error.message);
      const { final } = playRandom(r.value, rng, ({ before, actor, action, after }) => {
        if (action.type === 'PLAY_QUEST_CARD' && !action.success) {
          if (sideOf(before.players.find((p) => p.id === actor)!.role) !== 'evil') throw new Error('Good failed');
        }
        if (after.rejectCount > 5) throw new Error('reject overflow');
        if (after.lady && new Set(after.lady.holderHistory).size !== after.lady.holderHistory.length) {
          throw new Error('Lady given twice to the same player');
        }
      });
      if (!final.winner) throw new Error('no winner');
      wins[final.winner]++;
      if (g % 500 === 0) getPlayerView(final, final.players[0]!.id); // smoke
    }
    expect(wins.good + wins.evil).toBe(GAMES);
  });
});
