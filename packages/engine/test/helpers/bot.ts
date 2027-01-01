/**
 * TEST-ONLY random legal-action bot. Never shipped.
 */
import {
  applyAction,
  HOST_ID,
  legalActions,
  type Action,
  type GameState,
  type LegalAction,
  type PlayerId,
  type Rng,
} from '../../src';

function pick<T>(rng: Rng, xs: readonly T[]): T {
  return xs[rng.nextInt(xs.length)]!;
}

export function concretize(rng: Rng, la: LegalAction): Action {
  switch (la.type) {
    case 'ACK_ROLE':
      return { type: 'ACK_ROLE' };
    case 'CAST_VOTE':
      return { type: 'CAST_VOTE', approve: rng.nextInt(3) !== 0 };
    case 'PLAY_QUEST_CARD':
      return { type: 'PLAY_QUEST_CARD', success: la.canFail ? rng.nextInt(2) === 0 : true };
    case 'PROPOSE_TEAM': {
      const pool = la.candidates.slice();
      const team: PlayerId[] = [];
      while (team.length < la.teamSize) team.push(pool.splice(rng.nextInt(pool.length), 1)[0]!);
      return { type: 'PROPOSE_TEAM', playerIds: team };
    }
    case 'LADY_EXAMINE':
      return { type: 'LADY_EXAMINE', targetId: pick(rng, la.targets) };
    case 'ASSASSINATE':
      return { type: 'ASSASSINATE', targetId: pick(rng, la.targets) };
    case 'HOST_ADVANCE':
      return { type: 'HOST_ADVANCE' };
  }
}

/** All (actor, legal action) pairs; HOST_ID included. */
export function allChoices(s: GameState): { actor: PlayerId; la: LegalAction }[] {
  const out: { actor: PlayerId; la: LegalAction }[] = [];
  for (const actor of [HOST_ID, ...s.players.map((p) => p.id)]) {
    for (const la of legalActions(s, actor)) {
      // The leader's HOST_ADVANCE duplicates the host's; keep one.
      if (la.type === 'HOST_ADVANCE' && actor !== HOST_ID) continue;
      out.push({ actor, la });
    }
  }
  return out;
}

export interface BotStep {
  before: GameState;
  actor: PlayerId;
  action: Action;
  after: GameState;
}

/** Plays a game to completion with random legal actions. */
export function playRandom(
  start: GameState,
  rng: Rng,
  onStep?: (step: BotStep) => void,
  maxSteps = 2000,
): { final: GameState; steps: number } {
  let s = start;
  let steps = 0;
  while (s.phase !== 'GAME_OVER') {
    if (steps++ > maxSteps) throw new Error('Game did not terminate');
    const choices = allChoices(s);
    if (choices.length === 0) throw new Error(`Stuck in ${s.phase}`);
    const { actor, la } = pick(rng, choices);
    const action = concretize(rng, la);
    const r = applyAction(s, actor, action);
    if (!r.ok) throw new Error(`Legal action rejected: ${r.error.code} ${JSON.stringify(action)}`);
    onStep?.({ before: s, actor, action, after: r.value });
    s = r.value;
  }
  return { final: s, steps };
}
