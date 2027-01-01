import { describe, expect, it } from 'vitest';
import { ActionSchema, C2S, Payloads, RoomCode } from '../src';

describe('protocol schemas', () => {
  it('every client event has a payload schema and vice versa', () => {
    expect(Object.values(C2S).sort()).toEqual(Object.keys(Payloads).sort());
  });
  it('room codes normalise and reject ambiguous letters', () => {
    expect(RoomCode.parse(' abcd ')).toBe('ABCD');
    expect(RoomCode.safeParse('ABCO').success).toBe(false);
    expect(RoomCode.safeParse('ABC').success).toBe(false);
    expect(RoomCode.safeParse('AB1D').success).toBe(false);
  });
  it('actions are strict', () => {
    expect(ActionSchema.safeParse({ type: 'CAST_VOTE', approve: true }).success).toBe(true);
    expect(ActionSchema.safeParse({ type: 'CAST_VOTE', approve: 'yes' }).success).toBe(false);
    expect(ActionSchema.safeParse({ type: 'CAST_VOTE', approve: true, actorId: 'p1' }).success).toBe(false);
    expect(ActionSchema.safeParse({ type: 'HACK' }).success).toBe(false);
    expect(ActionSchema.safeParse({ type: 'HOST_ADVANCE', from: 'NIGHT' }).success).toBe(true);
  });
  it('names are trimmed and bounded', () => {
    const add = Payloads['lobby:addPlayer'];
    expect(add.parse({ name: '  Priya ' })).toEqual({ name: 'Priya' });
    expect(add.safeParse({ name: '   ' }).success).toBe(false);
    expect(add.safeParse({ name: 'x'.repeat(21) }).success).toBe(false);
  });
});
