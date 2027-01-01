import { buildDeck, sideOf } from './config';
import { currentLeaderId } from './reducer';
import type {
  GameState,
  NarrationMode,
  Phase,
  PlayerId,
  QuestRecord,
  Role,
  Side,
  TimelineEvent,
  WinReason,
} from './types';
import { nightKnowledge, type KnownPlayer } from './visibility';

/**
 * Views are the ONLY thing sent to clients. `PublicView` contains no secrets at all;
 * `PlayerView` adds exactly what one player is entitled to know.
 */

export interface PublicPlayer {
  id: PlayerId;
  name: string;
  seat: number;
}

export interface PublicLady {
  holderId: PlayerId;
  holderHistory: PlayerId[];
  /** Who examined whom; never the result. */
  examinations: { examinerId: PlayerId; targetId: PlayerId; afterQuest: number }[];
}

export interface VoteReveal {
  team: PlayerId[];
  votes: Record<PlayerId, boolean>;
  approved: boolean;
  approveCount: number;
  rejectCount: number;
}

export interface QuestReveal {
  questIndex: number;
  /** Sorted (successes first); conveys counts only, never who played which. */
  cards: ('success' | 'fail')[];
  successCount: number;
  failCount: number;
  result: 'success' | 'fail';
}

export interface GameOverInfo {
  winner: Side;
  reason: WinReason;
  roles: { playerId: PlayerId; role: Role; side: Side }[];
  assassination: { assassinId: PlayerId; targetId: PlayerId; hitMerlin: boolean } | null;
  /** Lady results are revealed at the end. */
  ladyResults: { examinerId: PlayerId; targetId: PlayerId; result: Side }[];
}

export interface PublicView {
  phase: Phase;
  round: number;
  players: PublicPlayer[];
  leaderId: PlayerId;
  rejectCount: number;
  proposalNumber: number;
  quests: QuestRecord[];
  /** The team proposed (TEAM_VOTE / VOTE_RESULT) or on quest (QUEST / QUEST_RESULT). */
  currentTeam: PlayerId[] | null;
  /** Who has voted so far (not what). */
  votesCast: PlayerId[];
  /** Present in VOTE_RESULT: votes are public once everyone has voted. */
  voteReveal: VoteReveal | null;
  /** How many team members have played (never who: hesitation would leak sides). */
  questCardsPlayedCount: number;
  /** Present in QUEST_RESULT. */
  questReveal: QuestReveal | null;
  /** Players who have acknowledged their role (NIGHT). */
  nightAcks: PlayerId[];
  lady: PublicLady | null;
  /** Public setup info: the full multiset of roles dealt (not who holds them). */
  setup: { deck: Role[]; goodCount: number; evilCount: number; ladyOfTheLake: boolean };
  narrationMode: NarrationMode;
  timeline: TimelineEvent[];
  gameOver: GameOverInfo | null;
}

export interface PlayerView extends PublicView {
  you: {
    id: PlayerId;
    name: string;
    seat: number;
    role: Role;
    side: Side;
    /** Night knowledge. `null` in classic narration mode (learned with eyes and thumbs). */
    knowledge: KnownPlayer[] | null;
    hasAckedRole: boolean;
    /** Your own vote in the current TEAM_VOTE, if cast. */
    myVote: boolean | null;
    hasPlayedQuestCard: boolean;
    isLeader: boolean;
    isOnTeam: boolean;
    holdsLady: boolean;
    /** Your private Lady of the Lake results. */
    ladyResults: { targetId: PlayerId; result: Side; afterQuest: number }[];
  };
}

export function getPublicView(state: GameState): PublicView {
  const n = state.players.length;
  const deck = buildDeck(n, state.config.roles);
  const lastEvent = state.timeline[state.timeline.length - 1];

  let voteReveal: VoteReveal | null = null;
  if (state.phase === 'VOTE_RESULT' && lastEvent?.type === 'PROPOSAL') {
    const approveCount = Object.values(lastEvent.votes).filter(Boolean).length;
    voteReveal = {
      team: lastEvent.team.slice(),
      votes: { ...lastEvent.votes },
      approved: lastEvent.approved,
      approveCount,
      rejectCount: n - approveCount,
    };
  }

  let questReveal: QuestReveal | null = null;
  if (state.phase === 'QUEST_RESULT' && lastEvent?.type === 'QUEST') {
    questReveal = {
      questIndex: lastEvent.round,
      cards: [
        ...Array<'success'>(lastEvent.successCount).fill('success'),
        ...Array<'fail'>(lastEvent.failCount).fill('fail'),
      ],
      successCount: lastEvent.successCount,
      failCount: lastEvent.failCount,
      result: lastEvent.result,
    };
  }

  const teamPhases: Phase[] = ['TEAM_VOTE', 'VOTE_RESULT', 'QUEST', 'QUEST_RESULT'];
  let currentTeam: PlayerId[] | null = null;
  if (state.phase === 'VOTE_RESULT' && lastEvent?.type === 'PROPOSAL') {
    currentTeam = lastEvent.team.slice();
  } else if (state.phase === 'QUEST_RESULT' && lastEvent?.type === 'QUEST') {
    currentTeam = lastEvent.team.slice();
  } else if (teamPhases.includes(state.phase) && state.currentTeam) {
    currentTeam = state.currentTeam.slice();
  }

  const gameOver: GameOverInfo | null =
    state.phase === 'GAME_OVER' && state.winner && state.winReason
      ? {
          winner: state.winner,
          reason: state.winReason,
          roles: state.players.map((p) => ({ playerId: p.id, role: p.role, side: sideOf(p.role) })),
          assassination: state.assassination ? { ...state.assassination } : null,
          ladyResults: (state.lady?.examinations ?? []).map((e) => ({
            examinerId: e.examinerId,
            targetId: e.targetId,
            result: e.result,
          })),
        }
      : null;

  return {
    phase: state.phase,
    round: state.round,
    players: state.players.map((p) => ({ id: p.id, name: p.name, seat: p.seat })),
    leaderId: currentLeaderId(state),
    rejectCount: state.rejectCount,
    proposalNumber: state.proposalNumber,
    quests: state.quests.map((q) => ({ ...q, team: q.team ? q.team.slice() : null })),
    currentTeam,
    votesCast:
      state.phase === 'TEAM_VOTE'
        ? state.players.filter((p) => p.id in state.votes).map((p) => p.id)
        : [],
    voteReveal,
    questCardsPlayedCount: state.phase === 'QUEST' ? Object.keys(state.questCards).length : 0,
    questReveal,
    nightAcks: state.nightAcks.slice(),
    lady: state.lady
      ? {
          holderId: state.lady.holderId,
          holderHistory: state.lady.holderHistory.slice(),
          examinations: state.lady.examinations.map((e) => ({
            examinerId: e.examinerId,
            targetId: e.targetId,
            afterQuest: e.afterQuest,
          })),
        }
      : null,
    setup: {
      deck,
      goodCount: deck.filter((r) => sideOf(r) === 'good').length,
      evilCount: deck.filter((r) => sideOf(r) === 'evil').length,
      ladyOfTheLake: state.config.ladyOfTheLake,
    },
    narrationMode: state.config.narrationMode,
    timeline: state.timeline.map((e) => structuredCopy(e)),
    gameOver,
  };
}

function structuredCopy(e: TimelineEvent): TimelineEvent {
  switch (e.type) {
    case 'PROPOSAL':
      return { ...e, team: e.team.slice(), votes: { ...e.votes } };
    case 'QUEST':
      return { ...e, team: e.team.slice() };
    default:
      return { ...e };
  }
}

/** Redacted view for one player. Throws if the player is not in the game. */
export function getPlayerView(state: GameState, playerId: PlayerId): PlayerView {
  const me = state.players.find((p) => p.id === playerId);
  if (!me) throw new Error(`Unknown player ${playerId}`);
  const pub = getPublicView(state);
  return {
    ...pub,
    you: {
      id: me.id,
      name: me.name,
      seat: me.seat,
      role: me.role,
      side: sideOf(me.role),
      knowledge:
        state.config.narrationMode === 'classic' ? null : nightKnowledge(state.players, me.id),
      hasAckedRole: state.nightAcks.includes(me.id),
      myVote: state.phase === 'TEAM_VOTE' && me.id in state.votes ? state.votes[me.id]! : null,
      hasPlayedQuestCard: state.phase === 'QUEST' && me.id in state.questCards,
      isLeader: pub.leaderId === me.id,
      isOnTeam: pub.currentTeam?.includes(me.id) ?? false,
      holdsLady: state.lady?.holderId === me.id,
      ladyResults: (state.lady?.examinations ?? [])
        .filter((e) => e.examinerId === me.id)
        .map((e) => ({ targetId: e.targetId, result: e.result, afterQuest: e.afterQuest })),
    },
  };
}
