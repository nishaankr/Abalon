import {
  getPlayerView,
  getPublicView,
  legalActions,
  pendingActors,
  type GameState,
  type Phase,
  type PlayerId,
} from '@avalon/engine';

/**
 * Pass & Play flow: decides who must hold the phone and which screen to show.
 * Pure, and built only from engine views / legal actions (no rule logic here).
 */

export type PrivateTask = 'night' | 'vote' | 'quest' | 'lady' | 'lady-result' | 'assassin';
export type VoteMode = 'tally' | 'private';

export interface FlowUi {
  /** Who has confirmed holding the phone behind the curtain. */
  handoff: PlayerId | null;
  /** Classic mode: narrator finished this game. */
  narrated: boolean;
  /** After a Lady examination, the examiner still sees the result before passing on. */
  ladyReveal: { examinerId: PlayerId; targetId: PlayerId } | null;
  voteMode: VoteMode;
}

export type Step =
  | {
      kind: 'private';
      task: PrivateTask;
      holderId: PlayerId;
      /** false = do not name the holder (Assassin) */ named: boolean;
    }
  | { kind: 'narrator' }
  | { kind: 'public'; phase: Phase };

export function nextStep(state: GameState, ui: FlowUi): Step {
  if (ui.ladyReveal)
    return {
      kind: 'private',
      task: 'lady-result',
      holderId: ui.ladyReveal.examinerId,
      named: true,
    };

  switch (state.phase) {
    case 'NIGHT': {
      const waiting = pendingActors(state);
      if (waiting.length > 0)
        return { kind: 'private', task: 'night', holderId: waiting[0]!, named: true };
      if (state.config.narrationMode === 'classic' && !ui.narrated) return { kind: 'narrator' };
      return { kind: 'public', phase: 'NIGHT' };
    }
    case 'TEAM_VOTE': {
      if (ui.voteMode === 'private') {
        const waiting = pendingActors(state);
        if (waiting.length > 0)
          return { kind: 'private', task: 'vote', holderId: waiting[0]!, named: true };
      }
      return { kind: 'public', phase: 'TEAM_VOTE' };
    }
    case 'QUEST': {
      const view = getPublicView(state);
      const next = (view.currentTeam ?? []).find(
        (id) => !getPlayerView(state, id).you.hasPlayedQuestCard,
      );
      if (next) return { kind: 'private', task: 'quest', holderId: next, named: true };
      return { kind: 'public', phase: 'QUEST' };
    }
    case 'LADY_OF_THE_LAKE': {
      const holder = getPublicView(state).lady?.holderId;
      if (holder) return { kind: 'private', task: 'lady', holderId: holder, named: true };
      return { kind: 'public', phase: state.phase };
    }
    case 'ASSASSINATION': {
      const assassin = state.players.find((p) =>
        legalActions(state, p.id).some((a) => a.type === 'ASSASSINATE'),
      );
      if (assassin)
        return { kind: 'private', task: 'assassin', holderId: assassin.id, named: false };
      return { kind: 'public', phase: state.phase };
    }
    default:
      return { kind: 'public', phase: state.phase };
  }
}
