import { describe, expect, it } from 'vitest';
import { gameIntensity, musicFor } from '../src/lib/music';

const q = (s: number, f: number) => [...Array(s).fill({ status: 'success' }), ...Array(f).fill({ status: 'fail' }), ...Array(5 - s - f).fill({ status: 'pending' })];
const at = (round: number, s: number, f: number, rejectCount = 0, phase = 'TEAM_PROPOSAL') => gameIntensity({ phase, round, rejectCount, quests: q(s, f) });

describe('music intensity', () => {
  it('starts calm and builds towards the end', () => {
    expect(at(0, 0, 0)).toBe(0);
    expect(at(1, 1, 0)).toBeLessThan(at(2, 1, 1));
    expect(at(2, 1, 1)).toBeLessThan(at(3, 2, 1));
    expect(at(4, 2, 2)).toBeGreaterThan(at(3, 2, 1));
    expect(at(4, 2, 2)).toBeGreaterThanOrEqual(0.75); // final decider is dark
  });
  it('rejections and an evil lead add pressure; assassination is near max', () => {
    expect(at(1, 0, 1, 3)).toBeGreaterThan(at(1, 0, 1, 0));
    expect(at(2, 0, 2)).toBeGreaterThan(at(2, 2, 0));
    expect(at(4, 3, 1, 0, 'ASSASSINATION')).toBe(0.95);
    expect(at(4, 2, 2, 4)).toBeLessThanOrEqual(0.9);
  });
});

describe('music for each moment', () => {
  const m = (phase: string, o: { round?: number; p?: number; rejects?: number; s?: number; f?: number; result?: string } = {}) =>
    musicFor({ phase, round: o.round ?? 0, proposalNumber: o.p ?? 1, rejectCount: o.rejects ?? 0, quests: q(o.s ?? 0, o.f ?? 0), questReveal: o.result ? { result: o.result } : null });

  it('is calm at first, and turns sinister when evil is close', () => {
    expect(m('NIGHT')).toBe('night');
    for (let p = 1; p <= 4; p++) expect(m('TEAM_PROPOSAL', { p })).toBe('day');
    expect(m('QUEST_RESULT', { result: 'success' })).toBe('day');
    expect(m('QUEST_RESULT', { result: 'fail' })).toBe('sinister');
    expect(m('TEAM_PROPOSAL', { rejects: 4, p: 5 })).toBe('sinister');
    expect(m('QUEST', { round: 3, s: 1, f: 2 })).toBe('sinister');
    expect(m('ASSASSINATION')).toBe('sinister');
  });
  it('sometimes turns sinister mid-game, but mostly does not', () => {
    const all = [1, 2, 3, 4].flatMap((round) => [1, 2, 3, 4].map((p) => m('TEAM_PROPOSAL', { round, p })));
    const n = all.filter((x) => x === 'sinister').length;
    expect(n).toBeGreaterThan(1);
    expect(n).toBeLessThan(all.length / 2);
  });
});
