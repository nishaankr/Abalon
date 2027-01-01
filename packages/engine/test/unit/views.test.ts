import { describe, expect, it } from 'vitest';
import {
  getPlayerView,
  getPublicView,
  HOST_ID,
  legalActions,
  pendingActors,
  pendingActorsExact,
  type Role,
} from '../../src';
import { act, finishNight, gameWithRoles, playQuest, proposeAndVote, round } from '../helpers/fixtures';

const R5: Role[] = ['merlin', 'loyal', 'loyal', 'assassin', 'minion'];

describe('views', () => {
  it('player view shows own role and knowledge; classic hides knowledge', () => {
    const s = gameWithRoles(R5, { leader: 0 });
    const v = getPlayerView(s, 'p0');
    expect(v.you).toMatchObject({ role: 'merlin', side: 'good', isLeader: true, hasAckedRole: false });
    expect(v.you.knowledge).toEqual([
      { playerId: 'p3', appearsAs: 'evil' },
      { playerId: 'p4', appearsAs: 'evil' },
    ]);
    expect(getPlayerView(gameWithRoles(R5, { classic: true }), 'p0').you.knowledge).toBeNull();
    expect(getPublicView(s).setup).toEqual({
      deck: ['merlin', 'loyal', 'loyal', 'assassin', 'minion'],
      goodCount: 3,
      evilCount: 2,
      ladyOfTheLake: false,
    });
    expect(() => getPlayerView(s, 'zz')).toThrow();
  });

  it('votes are hidden until all are cast, then revealed', () => {
    let s = finishNight(gameWithRoles(R5, { leader: 0 }));
    s = act(s, 'p0', { type: 'PROPOSE_TEAM', playerIds: ['p0', 'p1'] });
    s = act(s, 'p1', { type: 'CAST_VOTE', approve: false });
    const pub = getPublicView(s);
    expect(pub.votesCast).toEqual(['p1']);
    expect(pub.voteReveal).toBeNull();
    expect(pub.currentTeam).toEqual(['p0', 'p1']);
    expect(getPlayerView(s, 'p1').you.myVote).toBe(false);
    expect(getPlayerView(s, 'p2').you.myVote).toBeNull();
    expect(JSON.stringify(getPlayerView(s, 'p2'))).not.toContain('"approve"');
    for (const id of ['p0', 'p2', 'p3', 'p4']) s = act(s, id, { type: 'CAST_VOTE', approve: true });
    const rev = getPublicView(s).voteReveal!;
    expect(rev).toMatchObject({ approved: true, approveCount: 4, rejectCount: 1, team: ['p0', 'p1'] });
    expect(rev.votes.p1).toBe(false);
    expect(getPublicView(s).currentTeam).toEqual(['p0', 'p1']);
  });

  it('quest reveal shows counts only, sorted', () => {
    let s = finishNight(gameWithRoles(R5, { leader: 0 }));
    s = proposeAndVote(s, true, ['p3', 'p0']);
    s = act(s, 'p3', { type: 'PLAY_QUEST_CARD', success: false });
    expect(getPublicView(s).questCardsPlayedCount).toBe(1);
    expect(JSON.stringify(getPublicView(s))).not.toContain('"p3":false');
    expect(getPlayerView(s, 'p3').you.hasPlayedQuestCard).toBe(true);
    expect(getPlayerView(s, 'p3').you.isOnTeam).toBe(true);
    s = act(s, 'p0', { type: 'PLAY_QUEST_CARD', success: true });
    const pub = getPublicView(s);
    expect(pub.questReveal).toEqual({ questIndex: 0, cards: ['success', 'fail'], successCount: 1, failCount: 1, result: 'fail' });
    expect(pub.currentTeam).toEqual(['p0', 'p3']);
  });

  it('lady results are private to the examiner and public as who-examined-whom', () => {
    let s = finishNight(gameWithRoles(R5, { leader: 0, lady: true }));
    s = round(s, false);
    s = round(s, true, ['p0', 'p3', 'p4']);
    const holder = s.lady!.holderId; // p4
    s = act(s, holder, { type: 'LADY_EXAMINE', targetId: 'p3' });
    expect(getPlayerView(s, holder).you.ladyResults).toEqual([{ targetId: 'p3', result: 'evil', afterQuest: 1 }]);
    expect(getPlayerView(s, 'p0').you.ladyResults).toEqual([]);
    expect(getPublicView(s).lady!.examinations).toEqual([{ examinerId: holder, targetId: 'p3', afterQuest: 1 }]);
    expect(getPlayerView(s, 'p3').you.holdsLady).toBe(true);
  });

  it('game over reveals all roles, lady results and assassination', () => {
    let s = finishNight(gameWithRoles(R5, { leader: 0 }));
    for (let i = 0; i < 3; i++) s = round(s, false);
    expect(getPublicView(s).gameOver).toBeNull();
    s = act(s, 'p3', { type: 'ASSASSINATE', targetId: 'p1' });
    const go = getPublicView(s).gameOver!;
    expect(go.winner).toBe('good');
    expect(go.roles.map((r) => r.role)).toEqual(R5);
    expect(go.assassination).toEqual({ assassinId: 'p3', targetId: 'p1', hitMerlin: false });
    expect(getPublicView(s).timeline.map((e) => e.type)).toEqual([
      'PROPOSAL', 'QUEST', 'PROPOSAL', 'QUEST', 'PROPOSAL', 'QUEST', 'ASSASSINATION',
    ]);
  });
});

describe('legalActions / pendingActors', () => {
  it('describes what each actor can do', () => {
    let s = gameWithRoles(R5, { leader: 0, lady: true });
    expect(legalActions(s, 'p1')).toEqual([{ type: 'ACK_ROLE' }]);
    expect(pendingActors(s)).toHaveLength(5);
    expect(legalActions(s, HOST_ID)).toEqual([]);
    s = finishNight(s);
    expect(legalActions(s, 'p0')).toEqual([
      { type: 'PROPOSE_TEAM', teamSize: 2, candidates: ['p0', 'p1', 'p2', 'p3', 'p4'] },
    ]);
    expect(legalActions(s, 'p1')).toEqual([]);
    expect(pendingActors(s)).toEqual(['p0']);
    s = act(s, 'p0', { type: 'PROPOSE_TEAM', playerIds: ['p0', 'p3'] });
    expect(legalActions(s, 'p2')).toEqual([{ type: 'CAST_VOTE' }]);
    for (const p of s.players) s = act(s, p.id, { type: 'CAST_VOTE', approve: true });
    expect(legalActions(s, HOST_ID)).toEqual([{ type: 'HOST_ADVANCE' }]);
    expect(legalActions(s, 'p0')).toEqual([{ type: 'HOST_ADVANCE' }]);
    expect(pendingActors(s)).toEqual([]);
    s = act(s, HOST_ID, { type: 'HOST_ADVANCE' });
    expect(legalActions(s, 'p0')).toEqual([{ type: 'PLAY_QUEST_CARD', canFail: false }]);
    expect(legalActions(s, 'p3')).toEqual([{ type: 'PLAY_QUEST_CARD', canFail: true }]);
    expect(pendingActors(s)).toEqual(['p0', 'p3']);
    s = act(s, 'p3', { type: 'PLAY_QUEST_CARD', success: true });
    expect(pendingActors(s)).toEqual(['p0', 'p3']); // never narrows during a quest
    expect(pendingActorsExact(s)).toEqual(['p0']);
    expect(pendingActorsExact(gameWithRoles(R5))).toHaveLength(5);
    s = act(playQuest(s, false), HOST_ID, { type: 'HOST_ADVANCE' });
    s = round(s, false);
    expect(legalActions(s, 'p4')).toEqual([{ type: 'LADY_EXAMINE', targets: ['p0', 'p1', 'p2', 'p3'] }]);
    expect(pendingActors(s)).toEqual(['p4']);
    s = act(s, 'p4', { type: 'LADY_EXAMINE', targetId: 'p1' });
    s = round(s, false);
    expect(legalActions(s, 'p3')).toEqual([{ type: 'ASSASSINATE', targets: ['p0', 'p1', 'p2', 'p4'] }]);
    expect(legalActions(s, 'p4')).toEqual([]);
    expect(pendingActors(s)).toEqual([]); // assassin is not named publicly
    s = act(s, 'p3', { type: 'ASSASSINATE', targetId: 'p0' });
    expect(legalActions(s, 'p3')).toEqual([]);
    expect(pendingActors(s)).toEqual([]);
  });
});
