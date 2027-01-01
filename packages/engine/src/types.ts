/** Core types for the Avalon rules engine. Everything here is plain JSON-serialisable data. */

export type PlayerId = string;
export type Side = 'good' | 'evil';

/** Special roles that can be toggled on during setup. */
export type SpecialRole = 'merlin' | 'percival' | 'assassin' | 'morgana' | 'mordred' | 'oberon';
/** Every role a player can hold. `loyal` = Loyal Servant of Arthur, `minion` = Minion of Mordred. */
export type Role = SpecialRole | 'loyal' | 'minion';

export const GOOD_ROLES: readonly Role[] = ['merlin', 'percival', 'loyal'];
export const EVIL_ROLES: readonly Role[] = ['assassin', 'morgana', 'mordred', 'oberon', 'minion'];
export const SPECIAL_ROLES: readonly SpecialRole[] = [
  'merlin',
  'percival',
  'assassin',
  'morgana',
  'mordred',
  'oberon',
];

/** Reserved actor id for the table/host (Pass & Play device or LAN host board). */
export const HOST_ID = '__host__';

export type NarrationMode = 'app' | 'classic';
export type NarrationPace = 'slow' | 'normal' | 'fast';

/** Empty for v1. Future variants (e.g. rejectLimit, evilSeesRoles) are added here as optional keys. */
export type HouseRules = Record<string, never>;

export interface PlayerSeat {
  id: PlayerId;
  name: string;
}

export interface GameConfig {
  /** Seat order matters: leadership and Lady pass in this order. */
  players: PlayerSeat[];
  /** Enabled special roles. Remaining slots are filled with Loyal Servants / Minions. */
  roles: SpecialRole[];
  ladyOfTheLake: boolean;
  /** `app`: phones show night knowledge. `classic`: the narrator runs eyes/thumbs; app shows role only. */
  narrationMode: NarrationMode;
  houseRules: HouseRules;
}

export type Phase =
  | 'NIGHT'
  | 'TEAM_PROPOSAL'
  | 'TEAM_VOTE'
  | 'VOTE_RESULT'
  | 'QUEST'
  | 'QUEST_RESULT'
  | 'LADY_OF_THE_LAKE'
  | 'ASSASSINATION'
  | 'GAME_OVER';

export type QuestStatus = 'pending' | 'success' | 'fail';

export interface QuestRecord {
  index: number; // 0..4
  size: number;
  failsRequired: number; // 1, or 2 for Q4 with 7+ players
  status: QuestStatus;
  team: PlayerId[] | null;
  successCount: number | null;
  failCount: number | null;
}

export interface Player {
  id: PlayerId;
  name: string;
  seat: number;
  role: Role;
}

export interface LadyExamination {
  examinerId: PlayerId;
  targetId: PlayerId;
  /** Private: only the examiner may see this. */
  result: Side;
  afterQuest: number; // quest index the Lady was used after (1..3 → Q2..Q4)
}

export interface LadyState {
  holderId: PlayerId;
  /** Everyone who has ever held the token, in order (includes the current holder). */
  holderHistory: PlayerId[];
  examinations: LadyExamination[];
}

export type WinReason =
  | 'THREE_FAILS'
  | 'FIVE_REJECTIONS'
  | 'MERLIN_ASSASSINATED'
  | 'MERLIN_SURVIVED'
  | 'THREE_SUCCESSES';

export type TimelineEvent =
  | {
      type: 'PROPOSAL';
      round: number;
      proposalNumber: number;
      leaderId: PlayerId;
      team: PlayerId[];
      votes: Record<PlayerId, boolean>;
      approved: boolean;
    }
  | {
      type: 'QUEST';
      round: number;
      team: PlayerId[];
      successCount: number;
      failCount: number;
      result: 'success' | 'fail';
    }
  | { type: 'LADY'; round: number; examinerId: PlayerId; targetId: PlayerId }
  | { type: 'ASSASSINATION'; assassinId: PlayerId; targetId: PlayerId; hitMerlin: boolean };

export interface GameState {
  version: 1;
  config: GameConfig;
  players: Player[];
  phase: Phase;
  /** Current quest index, 0..4. */
  round: number;
  /** Seat index of the current leader. */
  leaderIndex: number;
  /** Consecutive rejected proposals (resets on approval). */
  rejectCount: number;
  /** 1-based proposal number within the current round. */
  proposalNumber: number;
  quests: QuestRecord[];
  currentTeam: PlayerId[] | null;
  /** Secret until every player has voted. */
  votes: Record<PlayerId, boolean>;
  /** Secret forever; only counts are revealed. true = Success. */
  questCards: Record<PlayerId, boolean>;
  /** Players who have acknowledged their role during NIGHT. */
  nightAcks: PlayerId[];
  lady: LadyState | null;
  assassination: { assassinId: PlayerId; targetId: PlayerId; hitMerlin: boolean } | null;
  winner: Side | null;
  winReason: WinReason | null;
  timeline: TimelineEvent[];
}

export type Action =
  | { type: 'ACK_ROLE' }
  | { type: 'PROPOSE_TEAM'; playerIds: PlayerId[] }
  | { type: 'CAST_VOTE'; approve: boolean }
  | { type: 'PLAY_QUEST_CARD'; success: boolean }
  | { type: 'LADY_EXAMINE'; targetId: PlayerId }
  | { type: 'ASSASSINATE'; targetId: PlayerId }
  /** "Continue" on reveal screens. `from` guards against double-taps skipping a screen. */
  | { type: 'HOST_ADVANCE'; from?: Phase };

export type ActionType = Action['type'];

export type RuleErrorCode =
  | 'INVALID_CONFIG'
  | 'UNKNOWN_PLAYER'
  | 'WRONG_PHASE'
  | 'NOT_YOUR_TURN'
  | 'INVALID_TEAM'
  | 'ALREADY_VOTED'
  | 'ALREADY_PLAYED'
  | 'NOT_ON_TEAM'
  | 'GOOD_CANNOT_FAIL'
  | 'INVALID_TARGET'
  | 'NOT_READY'
  | 'STALE_ADVANCE'
  | 'GAME_OVER';

export interface RuleError {
  code: RuleErrorCode;
  message: string;
}

export type Result<T, E = RuleError> = { ok: true; value: T } | { ok: false; error: E };

export const ok = <T>(value: T): Result<T, never> => ({ ok: true, value });
export const err = (code: RuleErrorCode, message: string): Result<never, RuleError> => ({
  ok: false,
  error: { code, message },
});
