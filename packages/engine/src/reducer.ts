import { LADY_AFTER_QUESTS, MAX_REJECTIONS, QUESTS_TO_WIN, sideOf, voteApproves } from './config';
import type { Action, GameState, PlayerId, Result, Side, WinReason } from './types';
import { HOST_ID, err, ok } from './types';

/** Plain-JSON deep clone (GameState is always JSON-serialisable). */
function clone<T>(value: T): T {
  if (Array.isArray(value)) return value.map(clone) as T;
  if (value !== null && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value)) out[k] = clone(v);
    return out as T;
  }
  return value;
}

export function currentLeaderId(state: GameState): PlayerId {
  return state.players[state.leaderIndex]!.id;
}

/** Who may press "continue" on reveal screens: the host/table, or the current leader. */
export function canAdvance(state: GameState, actorId: PlayerId): boolean {
  return actorId === HOST_ID || actorId === currentLeaderId(state);
}

/** True if the actor is allowed to send HOST_ADVANCE in the current phase (ignoring identity). */
export function advanceReady(state: GameState): boolean {
  switch (state.phase) {
    case 'NIGHT':
      return state.nightAcks.length === state.players.length;
    case 'VOTE_RESULT':
    case 'QUEST_RESULT':
      return true;
    default:
      return false;
  }
}

function finish(state: GameState, winner: Side, reason: WinReason): void {
  state.phase = 'GAME_OVER';
  state.winner = winner;
  state.winReason = reason;
  state.currentTeam = null;
}

function startNextProposal(state: GameState): void {
  state.phase = 'TEAM_PROPOSAL';
  state.currentTeam = null;
  state.votes = {};
  state.questCards = {};
}

function rotateLeader(state: GameState): void {
  state.leaderIndex = (state.leaderIndex + 1) % state.players.length;
}

function countQuests(state: GameState, status: 'success' | 'fail'): number {
  return state.quests.filter((q) => q.status === status).length;
}

function advance(state: GameState): void {
  switch (state.phase) {
    case 'NIGHT':
      startNextProposal(state);
      return;

    case 'VOTE_RESULT': {
      const last = state.timeline[state.timeline.length - 1];
      const approved = last?.type === 'PROPOSAL' && last.approved;
      // Leadership passes after every proposal, approved or not.
      rotateLeader(state);
      if (approved) {
        state.phase = 'QUEST';
        state.questCards = {};
        return;
      }
      if (state.rejectCount >= MAX_REJECTIONS) {
        finish(state, 'evil', 'FIVE_REJECTIONS');
        return;
      }
      state.proposalNumber += 1;
      startNextProposal(state);
      return;
    }

    case 'QUEST_RESULT': {
      if (countQuests(state, 'fail') >= QUESTS_TO_WIN) {
        finish(state, 'evil', 'THREE_FAILS');
        return;
      }
      if (countQuests(state, 'success') >= QUESTS_TO_WIN) {
        if (state.players.some((p) => p.role === 'merlin')) {
          state.phase = 'ASSASSINATION';
          state.currentTeam = null;
        } else {
          finish(state, 'good', 'THREE_SUCCESSES');
        }
        return;
      }
      if (state.lady && LADY_AFTER_QUESTS.includes(state.round)) {
        state.phase = 'LADY_OF_THE_LAKE';
        state.currentTeam = null;
        return;
      }
      nextRound(state);
      return;
    }

    /* c8 ignore next 2 */
    default:
      return;
  }
}

function nextRound(state: GameState): void {
  state.round += 1;
  state.proposalNumber = 1;
  startNextProposal(state);
}

/**
 * The state machine. Pure: returns a new state or a typed error.
 * `actorId` is a player id, or HOST_ID for the table/host device.
 */
export function applyAction(
  state: GameState,
  actorId: PlayerId,
  action: Action,
): Result<GameState> {
  if (state.phase === 'GAME_OVER') return err('GAME_OVER', 'The game is over.');

  const actor = state.players.find((p) => p.id === actorId);
  if (!actor && actorId !== HOST_ID) return err('UNKNOWN_PLAYER', `Unknown player ${actorId}.`);

  if (action.type === 'HOST_ADVANCE') {
    if (action.from !== undefined && action.from !== state.phase) {
      return err('STALE_ADVANCE', `Already moved on from ${action.from}.`);
    }
    if (!canAdvance(state, actorId)) {
      return err('NOT_YOUR_TURN', 'Only the host or the current leader can continue.');
    }
    if (!advanceReady(state)) {
      return err(
        state.phase === 'NIGHT' ? 'NOT_READY' : 'WRONG_PHASE',
        state.phase === 'NIGHT'
          ? 'Waiting for every player to see their role.'
          : `Cannot continue during ${state.phase}.`,
      );
    }
    const next = clone(state);
    advance(next);
    return ok(next);
  }

  if (!actor) return err('UNKNOWN_PLAYER', 'The host cannot take player actions.');

  switch (action.type) {
    case 'ACK_ROLE': {
      if (state.phase !== 'NIGHT') return err('WRONG_PHASE', 'Roles are acknowledged at night.');
      if (state.nightAcks.includes(actor.id)) return ok(state); // idempotent
      const next = clone(state);
      next.nightAcks.push(actor.id);
      return ok(next);
    }

    case 'PROPOSE_TEAM': {
      if (state.phase !== 'TEAM_PROPOSAL') return err('WRONG_PHASE', 'Not proposing a team now.');
      if (actor.id !== currentLeaderId(state)) {
        return err('NOT_YOUR_TURN', 'Only the leader proposes a team.');
      }
      const size = state.quests[state.round]!.size;
      const ids = action.playerIds;
      const unique = new Set(ids);
      if (ids.length !== size || unique.size !== size) {
        return err('INVALID_TEAM', `The team must be exactly ${size} different players.`);
      }
      if (!ids.every((id) => state.players.some((p) => p.id === id))) {
        return err('INVALID_TEAM', 'The team contains an unknown player.');
      }
      const next = clone(state);
      // Store in seat order so the order picked leaks nothing and displays consistently.
      next.currentTeam = next.players.filter((p) => unique.has(p.id)).map((p) => p.id);
      next.votes = {};
      next.phase = 'TEAM_VOTE';
      return ok(next);
    }

    case 'CAST_VOTE': {
      if (state.phase !== 'TEAM_VOTE') return err('WRONG_PHASE', 'No team vote in progress.');
      if (actor.id in state.votes) return err('ALREADY_VOTED', 'You have already voted.');
      const next = clone(state);
      next.votes[actor.id] = action.approve;
      if (Object.keys(next.votes).length === next.players.length) {
        const approvals = Object.values(next.votes).filter(Boolean).length;
        const approved = voteApproves(approvals, next.players.length);
        next.timeline.push({
          type: 'PROPOSAL',
          round: next.round,
          proposalNumber: next.proposalNumber,
          leaderId: currentLeaderId(next),
          team: next.currentTeam!.slice(),
          votes: { ...next.votes },
          approved,
        });
        next.rejectCount = approved ? 0 : next.rejectCount + 1;
        next.phase = 'VOTE_RESULT';
      }
      return ok(next);
    }

    case 'PLAY_QUEST_CARD': {
      if (state.phase !== 'QUEST') return err('WRONG_PHASE', 'No quest in progress.');
      if (!state.currentTeam!.includes(actor.id)) {
        return err('NOT_ON_TEAM', 'Only team members play quest cards.');
      }
      if (actor.id in state.questCards) return err('ALREADY_PLAYED', 'You already played a card.');
      if (!action.success && sideOf(actor.role) === 'good') {
        return err('GOOD_CANNOT_FAIL', 'Loyal servants of Arthur can only play Success.');
      }
      const next = clone(state);
      next.questCards[actor.id] = action.success;
      const team = next.currentTeam!;
      if (Object.keys(next.questCards).length === team.length) {
        const cards = Object.values(next.questCards);
        const failCount = cards.filter((c) => !c).length;
        const successCount = cards.length - failCount;
        const quest = next.quests[next.round]!;
        const result = failCount >= quest.failsRequired ? 'fail' : 'success';
        quest.status = result;
        quest.team = team.slice();
        quest.failCount = failCount;
        quest.successCount = successCount;
        next.timeline.push({
          type: 'QUEST',
          round: next.round,
          team: team.slice(),
          successCount,
          failCount,
          result,
        });
        next.questCards = {}; // never keep who played what once counted
        next.phase = 'QUEST_RESULT';
      }
      return ok(next);
    }

    case 'LADY_EXAMINE': {
      if (state.phase !== 'LADY_OF_THE_LAKE' || !state.lady) {
        return err('WRONG_PHASE', 'Lady of the Lake is not being used now.');
      }
      if (actor.id !== state.lady.holderId) {
        return err('NOT_YOUR_TURN', 'Only the Lady of the Lake holder examines.');
      }
      const target = state.players.find((p) => p.id === action.targetId);
      if (!target || state.lady.holderHistory.includes(target.id)) {
        return err('INVALID_TARGET', 'Choose a player who has never held the Lady of the Lake.');
      }
      const next = clone(state);
      const lady = next.lady!;
      lady.examinations.push({
        examinerId: actor.id,
        targetId: target.id,
        result: sideOf(target.role),
        afterQuest: next.round,
      });
      lady.holderId = target.id;
      lady.holderHistory.push(target.id);
      next.timeline.push({
        type: 'LADY',
        round: next.round,
        examinerId: actor.id,
        targetId: target.id,
      });
      nextRound(next);
      return ok(next);
    }

    case 'ASSASSINATE': {
      if (state.phase !== 'ASSASSINATION') return err('WRONG_PHASE', 'No assassination now.');
      if (actor.role !== 'assassin') return err('NOT_YOUR_TURN', 'Only the Assassin chooses.');
      const target = state.players.find((p) => p.id === action.targetId);
      if (!target || target.id === actor.id) {
        return err('INVALID_TARGET', 'Choose another player.');
      }
      const next = clone(state);
      const hitMerlin = target.role === 'merlin';
      next.assassination = { assassinId: actor.id, targetId: target.id, hitMerlin };
      next.timeline.push({
        type: 'ASSASSINATION',
        assassinId: actor.id,
        targetId: target.id,
        hitMerlin,
      });
      if (hitMerlin) finish(next, 'evil', 'MERLIN_ASSASSINATED');
      else finish(next, 'good', 'MERLIN_SURVIVED');
      return ok(next);
    }
  }
}
