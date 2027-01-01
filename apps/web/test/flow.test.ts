import { applyAction, createGame, HOST_ID, legalActions, seededRng, type Action, type GameState, type PlayerId } from '@avalon/engine';
import { describe, expect, it } from 'vitest';
import { concretize } from '../../../packages/engine/test/helpers/bot';
import { makeConfig } from '../../../packages/engine/test/helpers/fixtures';
import { nextStep, type FlowUi } from '@avalon/protocol';

/** Drives full games purely through the Pass & Play flow, like a table of humans would. */
function play(seed: number, voteMode: FlowUi['voteMode'], classic: boolean, lady: boolean) {
  const rng = seededRng(seed);
  const n = 5 + (seed % 6);
  const r = createGame(makeConfig(n, ['merlin', 'percival', 'morgana'], { ladyOfTheLake: lady, narrationMode: classic ? 'classic' : 'app' }), rng);
  if (!r.ok) throw new Error(r.error.message);
  let s: GameState = r.value;
  const ui: FlowUi = { handoff: null, narrated: false, ladyReveal: null, voteMode };
  const act = (actor: PlayerId, a: Action) => {
    const res = applyAction(s, actor, a);
    if (!res.ok) throw new Error(`${res.error.code} ${JSON.stringify(a)}`);
    s = res.value;
  };
  const doLegal = (actor: PlayerId, type: Action['type']) => {
    const la = legalActions(s, actor).find((l) => l.type === type);
    expect(la, `${actor} should be able to ${type} in ${s.phase}`).toBeDefined();
    const a = concretize(rng, la!);
    act(actor, a);
    return a;
  };
  let narrated = 0;
  for (let i = 0; i < 3000; i++) {
    const step = nextStep(s, ui);
    if (step.kind === 'private') {
      switch (step.task) {
        case 'night': doLegal(step.holderId, 'ACK_ROLE'); break;
        case 'vote': doLegal(step.holderId, 'CAST_VOTE'); break;
        case 'quest': doLegal(step.holderId, 'PLAY_QUEST_CARD'); break;
        case 'lady': {
          const a = doLegal(step.holderId, 'LADY_EXAMINE');
          if (a.type === 'LADY_EXAMINE') ui.ladyReveal = { examinerId: step.holderId, targetId: a.targetId };
          break;
        }
        case 'lady-result': ui.ladyReveal = null; break;
        case 'assassin':
          expect(step.named).toBe(false);
          doLegal(step.holderId, 'ASSASSINATE');
          break;
      }
      continue;
    }
    if (step.kind === 'narrator') {
      narrated++;
      ui.narrated = true;
      continue;
    }
    switch (step.phase) {
      case 'GAME_OVER':
        expect(narrated).toBe(classic ? 1 : 0);
        return s;
      case 'TEAM_PROPOSAL':
        doLegal(s.players[s.leaderIndex]!.id, 'PROPOSE_TEAM');
        break;
      case 'TEAM_VOTE':
        expect(voteMode).toBe('tally');
        for (const p of s.players) act(p.id, { type: 'CAST_VOTE', approve: rng.nextInt(3) > 0 });
        break;
      case 'NIGHT':
      case 'VOTE_RESULT':
      case 'QUEST_RESULT':
        act(HOST_ID, { type: 'HOST_ADVANCE', from: s.phase });
        break;
      default:
        throw new Error(`Public step should not happen in ${step.phase}`);
    }
  }
  throw new Error('did not finish');
}

describe('pass & play flow', () => {
  it.each([
    ['tally', false, false],
    ['tally', true, true],
    ['private', false, true],
    ['private', true, false],
  ] as const)('completes games (vote=%s classic=%s lady=%s)', (voteMode, classic, lady) => {
    for (let seed = 0; seed < 60; seed++) expect(play(seed, voteMode, classic, lady).phase).toBe('GAME_OVER');
  });
});
