import { describe, expect, it } from 'vitest';
import { applyAction, currentLeaderId, HOST_ID, type GameState, type Role } from '../../src';
import { act, finishNight, gameWithRoles, playQuest, proposeAndVote, round } from '../helpers/fixtures';

const R5: Role[] = ['merlin', 'loyal', 'loyal', 'assassin', 'minion'];
const R7: Role[] = ['merlin', 'percival', 'loyal', 'loyal', 'assassin', 'morgana', 'oberon'];

function code(s: GameState, actor: string, action: Parameters<typeof applyAction>[2]) {
  const r = applyAction(s, actor, action);
  return r.ok ? 'OK' : r.error.code;
}

describe('night', () => {
  it('requires every ack before continuing; acks are idempotent', () => {
    let s = gameWithRoles(R5, { leader: 0 });
    expect(code(s, HOST_ID, { type: 'HOST_ADVANCE' })).toBe('NOT_READY');
    s = act(s, 'p0', { type: 'ACK_ROLE' });
    expect(act(s, 'p0', { type: 'ACK_ROLE' })).toBe(s);
    for (const id of ['p1', 'p2', 'p3', 'p4']) s = act(s, id, { type: 'ACK_ROLE' });
    expect(code(s, 'p2', { type: 'HOST_ADVANCE' })).toBe('NOT_YOUR_TURN'); // not leader
    s = act(s, 'p0', { type: 'HOST_ADVANCE' }); // leader may continue
    expect(s.phase).toBe('TEAM_PROPOSAL');
    expect(code(s, 'p0', { type: 'ACK_ROLE' })).toBe('WRONG_PHASE');
  });
  it('rejects unknown actors and host player-actions', () => {
    const s = gameWithRoles(R5);
    expect(code(s, 'ghost', { type: 'ACK_ROLE' })).toBe('UNKNOWN_PLAYER');
    expect(code(s, HOST_ID, { type: 'ACK_ROLE' })).toBe('UNKNOWN_PLAYER');
  });
  it('STALE_ADVANCE guards double taps', () => {
    const s = finishNight(gameWithRoles(R5, { leader: 0 }));
    expect(code(s, HOST_ID, { type: 'HOST_ADVANCE', from: 'NIGHT' })).toBe('STALE_ADVANCE');
    expect(code(s, HOST_ID, { type: 'HOST_ADVANCE', from: 'TEAM_PROPOSAL' })).toBe('WRONG_PHASE');
  });
});

describe('team proposal and vote', () => {
  it('only the leader proposes exactly N distinct known players', () => {
    const s = finishNight(gameWithRoles(R5, { leader: 2 }));
    expect(code(s, 'p0', { type: 'PROPOSE_TEAM', playerIds: ['p0', 'p1'] })).toBe('NOT_YOUR_TURN');
    expect(code(s, 'p2', { type: 'PROPOSE_TEAM', playerIds: ['p0'] })).toBe('INVALID_TEAM');
    expect(code(s, 'p2', { type: 'PROPOSE_TEAM', playerIds: ['p0', 'p0'] })).toBe('INVALID_TEAM');
    expect(code(s, 'p2', { type: 'PROPOSE_TEAM', playerIds: ['p0', 'zz'] })).toBe('INVALID_TEAM');
    const t = act(s, 'p2', { type: 'PROPOSE_TEAM', playerIds: ['p4', 'p1'] });
    expect(t.phase).toBe('TEAM_VOTE');
    expect(t.currentTeam).toEqual(['p1', 'p4']); // seat order
    expect(code(t, 'p2', { type: 'PROPOSE_TEAM', playerIds: ['p0', 'p1'] })).toBe('WRONG_PHASE');
  });
  it('votes once each; reveal after all; strict majority; ties reject', () => {
    let s = finishNight(gameWithRoles(['merlin', 'loyal', 'loyal', 'loyal', 'assassin', 'minion'], { leader: 0 }));
    s = act(s, 'p0', { type: 'PROPOSE_TEAM', playerIds: ['p0', 'p1'] });
    expect(code(s, HOST_ID, { type: 'CAST_VOTE', approve: true })).toBe('UNKNOWN_PLAYER');
    s = act(s, 'p0', { type: 'CAST_VOTE', approve: true });
    expect(code(s, 'p0', { type: 'CAST_VOTE', approve: false })).toBe('ALREADY_VOTED');
    expect(code(s, HOST_ID, { type: 'HOST_ADVANCE' })).toBe('WRONG_PHASE');
    for (const [id, v] of [['p1', true], ['p2', true], ['p3', false], ['p4', false], ['p5', false]] as const) {
      s = act(s, id, { type: 'CAST_VOTE', approve: v });
    }
    expect(s.phase).toBe('VOTE_RESULT');
    const ev = s.timeline.at(-1)!;
    expect(ev.type === 'PROPOSAL' && ev.approved).toBe(false); // 3–3 tie rejects
    expect(s.rejectCount).toBe(1);
    expect(code(s, 'p0', { type: 'CAST_VOTE', approve: true })).toBe('WRONG_PHASE');
  });
  it('leadership passes after every proposal, approved or not; reject counter resets', () => {
    let s = finishNight(gameWithRoles(R5, { leader: 3 }));
    s = proposeAndVote(s, false);
    expect(currentLeaderId(s)).toBe('p4');
    expect(s.proposalNumber).toBe(2);
    s = proposeAndVote(s, false);
    expect(currentLeaderId(s)).toBe('p0'); // wraps
    expect(s.rejectCount).toBe(2);
    s = proposeAndVote(s, true);
    expect(s.phase).toBe('QUEST');
    expect(s.rejectCount).toBe(0);
    expect(currentLeaderId(s)).toBe('p1');
    s = act(playQuest(s, false), HOST_ID, { type: 'HOST_ADVANCE' });
    expect(s.round).toBe(1);
    expect(s.proposalNumber).toBe(1);
    expect(currentLeaderId(s)).toBe('p1');
  });
  it('five consecutive rejections: Evil wins', () => {
    let s = finishNight(gameWithRoles(R5, { leader: 0 }));
    for (let i = 0; i < 4; i++) s = proposeAndVote(s, false);
    expect(s.phase).toBe('TEAM_PROPOSAL');
    s = proposeAndVote(s, false);
    expect(s.phase).toBe('GAME_OVER');
    expect(s.winner).toBe('evil');
    expect(s.winReason).toBe('FIVE_REJECTIONS');
    expect(code(s, HOST_ID, { type: 'HOST_ADVANCE' })).toBe('GAME_OVER');
  });
  it('rejection counter persists across rounds only until an approval', () => {
    let s = finishNight(gameWithRoles(R5, { leader: 0 }));
    s = proposeAndVote(s, false);
    s = proposeAndVote(s, false);
    s = round(s, false);
    expect(s.rejectCount).toBe(0);
  });
});

describe('quests', () => {
  it('only team members play once; Good cannot fail', () => {
    let s = finishNight(gameWithRoles(R5, { leader: 0 }));
    s = proposeAndVote(s, true, ['p0', 'p3']); // merlin + assassin
    expect(code(s, 'p1', { type: 'PLAY_QUEST_CARD', success: true })).toBe('NOT_ON_TEAM');
    expect(code(s, 'p0', { type: 'PLAY_QUEST_CARD', success: false })).toBe('GOOD_CANNOT_FAIL');
    s = act(s, 'p3', { type: 'PLAY_QUEST_CARD', success: false });
    expect(code(s, 'p3', { type: 'PLAY_QUEST_CARD', success: true })).toBe('ALREADY_PLAYED');
    s = act(s, 'p0', { type: 'PLAY_QUEST_CARD', success: true });
    expect(s.phase).toBe('QUEST_RESULT');
    expect(s.quests[0]).toMatchObject({ status: 'fail', failCount: 1, successCount: 1, team: ['p0', 'p3'] });
    expect(s.questCards).toEqual({}); // who-played-what is discarded
    expect(code(s, 'p0', { type: 'PLAY_QUEST_CARD', success: true })).toBe('WRONG_PHASE');
  });
  it('Quest 4 with 7+ players needs two fails', () => {
    let s = finishNight(gameWithRoles(R7, { leader: 0 }));
    // Q1–Q3: alternate so the game is still open at Q4 (S, F, S).
    s = round(s, false, ['p0', 'p1']);
    s = round(s, true, ['p0', 'p1', 'p4']);
    s = round(s, false, ['p0', 'p1', 'p2']);
    expect(s.round).toBe(3);
    // One fail on Q4 → still success.
    s = proposeAndVote(s, true, ['p0', 'p1', 'p2', 'p4']);
    s = playQuest(s, true);
    expect(s.quests[3]).toMatchObject({ status: 'success', failCount: 1, failsRequired: 2 });
  });
  it('Quest 4 with 7+ players fails on two fails', () => {
    let s = finishNight(gameWithRoles(R7, { leader: 0 }));
    s = round(s, false, ['p0', 'p1']);
    s = round(s, true, ['p0', 'p1', 'p4']);
    s = round(s, false, ['p0', 'p1', 'p2']);
    s = proposeAndVote(s, true, ['p0', 'p1', 'p4', 'p5']);
    s = playQuest(s, true);
    expect(s.quests[3]).toMatchObject({ status: 'fail', failCount: 2 });
  });
  it('three fails: Evil wins', () => {
    let s = finishNight(gameWithRoles(R5, { leader: 0 }));
    for (let i = 0; i < 3; i++) s = round(s, true, s.round === 1 ? ['p0', 'p3', 'p4'] : ['p0', 'p3']);
    expect(s).toMatchObject({ phase: 'GAME_OVER', winner: 'evil', winReason: 'THREE_FAILS' });
  });
});

describe('assassination', () => {
  const toAssassination = () => {
    let s = finishNight(gameWithRoles(R5, { leader: 0 }));
    for (let i = 0; i < 3; i++) s = round(s, false);
    return s;
  };
  it('three successes with Merlin → ASSASSINATION; hitting Merlin: Evil wins', () => {
    const s = toAssassination();
    expect(s.phase).toBe('ASSASSINATION');
    expect(code(s, 'p4', { type: 'ASSASSINATE', targetId: 'p0' })).toBe('NOT_YOUR_TURN');
    expect(code(s, 'p3', { type: 'ASSASSINATE', targetId: 'p3' })).toBe('INVALID_TARGET');
    expect(code(s, 'p3', { type: 'ASSASSINATE', targetId: 'zz' })).toBe('INVALID_TARGET');
    const done = act(s, 'p3', { type: 'ASSASSINATE', targetId: 'p0' });
    expect(done).toMatchObject({ phase: 'GAME_OVER', winner: 'evil', winReason: 'MERLIN_ASSASSINATED' });
    expect(done.assassination).toEqual({ assassinId: 'p3', targetId: 'p0', hitMerlin: true });
  });
  it('missing Merlin: Good wins', () => {
    const done = act(toAssassination(), 'p3', { type: 'ASSASSINATE', targetId: 'p1' });
    expect(done).toMatchObject({ winner: 'good', winReason: 'MERLIN_SURVIVED' });
  });
  it('no Merlin in game: three successes → Good wins immediately', () => {
    let s = finishNight(gameWithRoles(['loyal', 'loyal', 'loyal', 'minion', 'minion'], { leader: 0 }));
    for (let i = 0; i < 3; i++) s = round(s, false);
    expect(s).toMatchObject({ phase: 'GAME_OVER', winner: 'good', winReason: 'THREE_SUCCESSES' });
    expect(code(s, 'p3', { type: 'ASSASSINATE', targetId: 'p0' })).toBe('GAME_OVER');
  });
  it('rejects assassination outside the phase', () => {
    const s = finishNight(gameWithRoles(R5, { leader: 0 }));
    expect(code(s, 'p3', { type: 'ASSASSINATE', targetId: 'p0' })).toBe('WRONG_PHASE');
  });
});

describe('Lady of the Lake', () => {
  const R8: Role[] = ['merlin', 'percival', 'loyal', 'loyal', 'loyal', 'assassin', 'morgana', 'minion'];
  it('used after Q2, Q3, Q4; holder examines a never-holder; token passes', () => {
    let s = finishNight(gameWithRoles(R8, { leader: 1, lady: true }));
    expect(s.lady!.holderId).toBe('p0'); // right of the first leader
    s = round(s, true, ['p0', 'p5', 'p2']); // Q1 fail — no Lady after Q1
    expect(s.phase).toBe('TEAM_PROPOSAL');
    s = round(s, false); // Q2 success
    expect(s.phase).toBe('LADY_OF_THE_LAKE');
    expect(code(s, 'p1', { type: 'LADY_EXAMINE', targetId: 'p5' })).toBe('NOT_YOUR_TURN');
    expect(code(s, 'p0', { type: 'LADY_EXAMINE', targetId: 'p0' })).toBe('INVALID_TARGET');
    expect(code(s, 'p0', { type: 'LADY_EXAMINE', targetId: 'nope' })).toBe('INVALID_TARGET');
    s = act(s, 'p0', { type: 'LADY_EXAMINE', targetId: 'p5' });
    expect(s.lady!.examinations[0]).toEqual({ examinerId: 'p0', targetId: 'p5', result: 'evil', afterQuest: 1 });
    expect(s.lady!.holderId).toBe('p5');
    expect(s.phase).toBe('TEAM_PROPOSAL');
    expect(s.round).toBe(2);
    s = round(s, true, ['p0', 'p5', 'p1', 'p2']); // Q3 fail
    expect(s.phase).toBe('LADY_OF_THE_LAKE');
    expect(code(s, 'p5', { type: 'LADY_EXAMINE', targetId: 'p0' })).toBe('INVALID_TARGET'); // held before
    s = act(s, 'p5', { type: 'LADY_EXAMINE', targetId: 'p2' });
    expect(s.lady!.examinations[1]!.result).toBe('good');
    s = round(s, false); // Q4 success → 2–2
    expect(s.phase).toBe('LADY_OF_THE_LAKE');
    s = act(s, 'p2', { type: 'LADY_EXAMINE', targetId: 'p3' });
    s = round(s, false); // Q5 success → assassination, no Lady after Q5
    expect(s.phase).toBe('ASSASSINATION');
    expect(code(s, 'p3', { type: 'LADY_EXAMINE', targetId: 'p4' })).toBe('WRONG_PHASE');
  });
  it('skipped when the game is decided', () => {
    let s = finishNight(gameWithRoles(R5, { leader: 0, lady: true }));
    s = round(s, false);
    s = round(s, false);
    expect(s.phase).toBe('LADY_OF_THE_LAKE');
    s = act(s, s.lady!.holderId, { type: 'LADY_EXAMINE', targetId: 'p1' });
    s = round(s, false); // third success decides: no Lady
    expect(s.phase).toBe('ASSASSINATION');
  });
  it('not used when disabled', () => {
    let s = finishNight(gameWithRoles(R5, { leader: 0 }));
    s = round(s, false);
    s = round(s, true, ['p0', 'p3', 'p4']);
    expect(s.phase).toBe('TEAM_PROPOSAL');
    expect(code(s, 'p0', { type: 'LADY_EXAMINE', targetId: 'p1' })).toBe('WRONG_PHASE');
  });
});
