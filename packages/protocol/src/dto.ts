import type { PrivateTask } from './flow';
import type {
  LegalAction,
  NarrationLine,
  NarrationMode,
  NarrationPace,
  PlayerId,
  PlayerView,
  PublicView,
  RuleErrorCode,
  SetupValidation,
  SpecialRole,
} from '@avalon/engine';

/** Shared data shapes sent from server to clients. */

export type ProtocolErrorCode =
  | 'BAD_PAYLOAD'
  | 'ROOM_NOT_FOUND'
  | 'NOT_AUTHORIZED'
  | 'NOT_IN_ROOM'
  | 'NAME_TAKEN'
  | 'ROOM_FULL'
  | 'GAME_IN_PROGRESS'
  | 'NO_GAME'
  | 'INVALID_SEATS'
  | 'INVALID_SETUP'
  | 'ROOM_LIMIT'
  | 'NOT_UNLOCKED'
  | 'INTERNAL';

export type ErrorCode = ProtocolErrorCode | RuleErrorCode;

export interface AckError {
  code: ErrorCode;
  message: string;
}

export type AckResult<T = null> = { ok: true; data: T } | { ok: false; error: AckError };

export interface LobbyConfig {
  roles: SpecialRole[];
  ladyOfTheLake: boolean;
  narrationMode: NarrationMode;
  narrationPace: NarrationPace;
}

export interface LobbyPlayer {
  id: PlayerId;
  name: string;
  seat: number;
}

export type RoomStatus = 'lobby' | 'in-game';

/** Who must hold the secret phone and why (table mode). Never names the Assassin. */
export interface Handoff {
  task: PrivateTask;
  /** null when the holder must not be named publicly (the Assassin). */
  holderId: PlayerId | null;
  /** The holder pressed "I am …" and is looking at their private screen. */
  unlocked: boolean;
}

export interface LobbyState {
  roomCode: string;
  /** Increases on every change. Clients should ignore pushes with a lower revision. */
  revision: number;
  status: RoomStatus;
  /** In seat order. */
  players: LobbyPlayer[];
  config: LobbyConfig;
  /** Live setup validation (errors block Start; warnings are shown). */
  validation: SetupValidation;
  canStart: boolean;
  hostConnected: boolean;
}

export interface HostGameState {
  view: PublicView;
  /** What the host device may do (currently only HOST_ADVANCE). */
  legal: LegalAction[];
  /** Night script for the narrator (classic mode, or for atmosphere in app mode). */
  nightScript: NarrationLine[];
}

/** Payload of `state:host`. */
export interface HostState {
  lobby: LobbyState;
  game: HostGameState | null;
  table: {
    /** URL encoded in the pairing QR for the secret phone (contains its token). */
    pairUrl: string;
    terminalConnected: boolean;
    handoff: Handoff | null;
  };
}

/** Payload of `state:terminal` (the shared secret phone). */
export interface TerminalState {
  roomCode: string;
  revision: number;
  status: RoomStatus;
  players: { id: PlayerId; name: string }[];
  /** Phase of the game (public info), or null in the lobby. */
  phase: PublicView['phase'] | null;
  handoff: (Handoff & { holderName: string | null }) | null;
  /** ONLY present while unlocked: the holder's private view and what they may do. */
  view: PlayerView | null;
  legal: LegalAction[];
}

export interface RoomCreated {
  roomCode: string;
  hostToken: string;
}

/** GET /api/rooms/:code */
export interface RoomSummary {
  exists: boolean;
  roomCode: string;
  status: RoomStatus | null;
  playerCount: number;
}

/** GET /api/health */
export interface Health {
  ok: true;
  version: string;
}

/** GET /api/lan */
export interface LanInfo {
  port: number;
  /** Candidate base URLs, best first (private LAN IPv4 first). */
  urls: string[];
}
