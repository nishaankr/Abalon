import { existsSync, statSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { prologueFor } from '../src/narrator/lines';
import { SCENES } from '../src/narrator/cinema/scenes';

describe('the prologue pictures', () => {
  const order = prologueFor(['merlin']);

  it('has a scene for every part of the prologue', () => {
    expect(Object.keys(SCENES).sort()).toEqual([...order].sort());
  });

  it('ships its small picture sheet', () => {
    const sheet = new URL('../public/placeholder/art/camelot.png', import.meta.url);
    expect(existsSync(sheet)).toBe(true);
    expect(statSync(sheet).size).toBeLessThan(20_000);
  });
});
