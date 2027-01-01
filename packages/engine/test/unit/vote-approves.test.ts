import { describe, expect, it } from 'vitest';
import { voteApproves } from '../../src';

describe('voteApproves', () => {
  it('needs a strict majority; ties reject', () => {
    expect([2, 3].map((yes) => voteApproves(yes, 5))).toEqual([false, true]);
    expect([3, 4].map((yes) => voteApproves(yes, 6))).toEqual([false, true]);
    expect([5, 6].map((yes) => voteApproves(yes, 10))).toEqual([false, true]);
  });
});
