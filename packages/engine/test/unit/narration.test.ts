import { describe, expect, it } from 'vitest';
import { buildNightScript, type SpecialRole } from '../../src';

const OPTIONAL: SpecialRole[] = ['percival', 'morgana', 'mordred', 'oberon'];

/** Every subset of optional roles, with and without Merlin/Assassin. */
function combos(): SpecialRole[][] {
  const out: SpecialRole[][] = [];
  for (const merlin of [false, true]) {
    for (let mask = 0; mask < 1 << OPTIONAL.length; mask++) {
      const roles = OPTIONAL.filter((_, i) => mask & (1 << i));
      if (!merlin && roles.includes('percival')) continue; // invalid setup
      out.push(merlin ? ['merlin', 'assassin', ...roles] : roles);
    }
  }
  return out;
}

describe('buildNightScript', () => {
  it.each(combos().map((c) => [c.join('+') || 'none', c] as const))('script for %s', (_name, roles) => {
    const script = buildNightScript({ roles });
    expect(script.map((l) => `${l.id} (${l.pauseMs}ms): ${l.text}`)).toMatchSnapshot();
    expect(script[0]!.id).toBe('close-eyes');
    expect(script.at(-1)!.id).toBe('all-open');
    expect(new Set(script.map((l) => l.id)).size).toBe(script.length);
  });
  it('each line id always has the same text (one audio clip per id)', () => {
    const byId = new Map<string, string>();
    for (const roles of combos()) {
      for (const l of buildNightScript({ roles })) {
        expect(byId.get(l.id) ?? l.text).toBe(l.text);
        byId.set(l.id, l.text);
      }
    }
    expect(byId.size).toBe(17);
  });
  it('pace scales pauses', () => {
    const normal = buildNightScript({ roles: ['merlin'] });
    const slow = buildNightScript({ roles: ['merlin'] }, 'slow');
    const fast = buildNightScript({ roles: ['merlin'] }, 'fast');
    expect(slow[1]!.pauseMs).toBe(normal[1]!.pauseMs * 1.5);
    expect(fast[1]!.pauseMs).toBe(normal[1]!.pauseMs * 0.6);
  });
  it('matches the full-setup example in PLAN §8', () => {
    const ids = buildNightScript({ roles: ['merlin', 'percival', 'morgana', 'mordred', 'oberon'] }).map((l) => l.id);
    expect(ids).toEqual([
      'close-eyes', 'evil-open-oberon', 'evil-close', 'evil-thumbs-oberon-mordred', 'merlin-open', 'merlin-close',
      'percival-thumbs-morgana', 'percival-open-morgana', 'percival-close-morgana', 'all-open',
    ]);
  });
});
