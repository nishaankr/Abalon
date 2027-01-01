import { sideOf } from './config';
import { advanceReady, canAdvance, currentLeaderId } from './reducer';
import type { GameState, PlayerId } from './types';

/**
 * Descriptors of what an actor may do right now. Richer than raw `Action`s so the UI can
 * render controls directly (e.g. "pick exactly 3 of these players").
 */
export type LegalAction =
  | { type: 'ACK_ROLE' }
  | { type: 'PROPOSE_TEAM'; teamSize: number; candidates: PlayerId[] }
  | { type: 'CAST_VOTE' }
  /**
   * `canFail` is true only for Evil team members. UIs must still render an identical
   * Success/Fail layout for everyone (Fail inert for Good) so a glance reveals nothing.
   */
  | { type: 'PLAY_QUEST_CARD'; canFail: boolean }
  | { type: 'LADY_EXAMINE'; targets: PlayerId[] }
  | { type: 'ASSASSINATE'; targets: PlayerId[] }
  | { type: 'HOST_ADVANCE' };

/** Legal actions for a player (or HOST_ID). Empty when there is nothing to do. */
export function legalActions(state: GameState, actorId: PlayerId): LegalAction[] {
  if (state.phase === 'GAME_OVER') return [];
  const out: LegalAction[] = [];
  const me = state.players.find((p) => p.id === actorId);

  if (me) {
    switch (state.phase) {
      case 'NIGHT':
        if (!state.nightAcks.includes(me.id)) out.push({ type: 'ACK_ROLE' });
        break;
      case 'TEAM_PROPOSAL':
        if (me.id === currentLeaderId(state)) {
          out.push({
            type: 'PROPOSE_TEAM',
            teamSize: state.quests[state.round]!.size,
            candidates: state.players.map((p) => p.id),
          });
        }
        break;
      case 'TEAM_VOTE':
        if (!(me.id in state.votes)) out.push({ type: 'CAST_VOTE' });
        break;
      case 'QUEST':
        if (state.currentTeam?.includes(me.id) && !(me.id in state.questCards)) {
          out.push({ type: 'PLAY_QUEST_CARD', canFail: sideOf(me.role) === 'evil' });
        }
        break;
      case 'LADY_OF_THE_LAKE':
        if (state.lady && state.lady.holderId === me.id) {
          const history = state.lady.holderHistory;
          out.push({
            type: 'LADY_EXAMINE',
            targets: state.players.filter((p) => !history.includes(p.id)).map((p) => p.id),
          });
        }
        break;
      case 'ASSASSINATION':
        if (me.role === 'assassin') {
          out.push({
            type: 'ASSASSINATE',
            targets: state.players.filter((p) => p.id !== me.id).map((p) => p.id),
          });
        }
        break;
      default:
        break;
    }
  }

  if (canAdvance(state, actorId) && advanceReady(state)) out.push({ type: 'HOST_ADVANCE' });
  return out;
}

/** Like pendingActors, but exact (server-internal only: never send this for QUEST). */
export function pendingActorsExact(state: GameState): PlayerId[] {
  if (state.phase === 'QUEST') {
    return (state.currentTeam ?? []).filter((id) => !(id in state.questCards));
  }
  return pendingActors(state);
}

/**
 * Players whose input the game is waiting on (for "Waiting for X…" UI and reconnect pauses).
 * Does not include the host/leader "continue" step.
 */
export function pendingActors(state: GameState): PlayerId[] {
  switch (state.phase) {
    case 'NIGHT':
      return state.players.filter((p) => !state.nightAcks.includes(p.id)).map((p) => p.id);
    case 'TEAM_PROPOSAL':
      return [currentLeaderId(state)];
    case 'TEAM_VOTE':
      return state.players.filter((p) => !(p.id in state.votes)).map((p) => p.id);
    case 'QUEST':
      // The whole team: naming who has not played yet would leak sides through hesitation.
      return (state.currentTeam ?? []).slice();
    case 'LADY_OF_THE_LAKE':
      return state.lady ? [state.lady.holderId] : [];
    case 'ASSASSINATION':
      // Public: "the Assassin is choosing" — do not name them.
      return [];
    default:
      return [];
  }
}
