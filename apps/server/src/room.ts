import {
  applyAction,
  buildNightScript,
  createGame,
  getPlayerView,
  getPublicView,
  HOST_ID,
  legalActions,
  MAX_PLAYERS,
  validateSetup,
  type Action,
  type GameState,
  type Phase,
  type PlayerId,
  type Rng,
} from '@avalon/engine';
import { nextStep, type Handoff, type TerminalState } from '@avalon/protocol';
import type {
  AckError,
  ErrorCode,
  HostState,
  LobbyConfig,
  LobbyState,
  RoomSummary,
} from '@avalon/protocol';

/**
 * A room = a lobby + (optionally) a running game. No rule logic lives here: all game
 * decisions go through the engine. This class only manages seats, tokens and presence.
 */

export interface SeatRecord {
  id: PlayerId;
  name: string;
}

export interface RoomSnapshot {
  version: 1;
  code: string;
  hostToken: string;
  createdAt: number;
  updatedAt: number;
  /** Monotonic change counter (persisted so it keeps increasing across restarts). */
  revision: number;
  config: LobbyConfig;
  seats: SeatRecord[];
  game: GameState | null;
  /** Secret-phone pairing token. */
  terminalToken: string;
  /** The Lady's examiner still has the result on the secret phone. */
  ladyReveal?: { examinerId: PlayerId; targetId: PlayerId } | null;
}

/** Actions the laptop may take on a player's behalf (public ones only). */
const PUBLIC_ACTIONS: ReadonlySet<Action['type']> = new Set(['PROPOSE_TEAM']);
/** Which private action each secret-phone task allows. */
const TASK_ACTION = {
  night: 'ACK_ROLE',
  vote: 'CAST_VOTE',
  quest: 'PLAY_QUEST_CARD',
  lady: 'LADY_EXAMINE',
  assassin: 'ASSASSINATE',
} as const;

export interface RoomDeps {
  newToken(): string;
  newPlayerId(): string;
  rng(): Rng;
  now(): number;
}

export type RoomResult<T> = { ok: true; data: T } | { ok: false; error: AckError };
const fail = (code: ErrorCode, message: string): { ok: false; error: AckError } => ({
  ok: false,
  error: { code, message },
});
const done = <T>(data: T): { ok: true; data: T } => ({ ok: true, data });

export const DEFAULT_CONFIG: LobbyConfig = {
  roles: ['merlin', 'assassin'],
  ladyOfTheLake: false,
  narrationMode: 'app',
  narrationPace: 'normal',
};

export class Room {
  readonly code: string;
  readonly hostToken: string;
  readonly createdAt: number;
  updatedAt: number;
  revision: number;
  config: LobbyConfig;
  seats: SeatRecord[];
  game: GameState | null;
  readonly terminalToken: string;
  ladyReveal: { examinerId: PlayerId; targetId: PlayerId } | null;
  /** Who pressed "I am …" on the secret phone (not persisted: restart re-curtains). */
  private terminalHolder: PlayerId | null = null;

  /** Live presence (not persisted). */
  private hostSockets = 0;
  private terminalSockets = 0;

  constructor(
    snapshot: RoomSnapshot,
    private readonly deps: RoomDeps,
    fromDisk = false,
  ) {
    this.code = snapshot.code;
    this.hostToken = snapshot.hostToken;
    this.createdAt = snapshot.createdAt;
    this.updatedAt = snapshot.updatedAt;
    // Clients drop pushes with a lower revision, and presence bumps are not persisted, so
    // jump far ahead after a restart to stay above anything a client has already seen.
    this.revision = (snapshot.revision ?? 0) + (fromDisk ? 1_000_000 : 0);
    this.config = snapshot.config;
    this.seats = snapshot.seats;
    this.game = snapshot.game;
    this.terminalToken = snapshot.terminalToken;
    this.ladyReveal = snapshot.ladyReveal ?? null;
  }

  static create(code: string, deps: RoomDeps): Room {
    const now = deps.now();
    return new Room(
      {
        version: 1,
        code,
        hostToken: deps.newToken(),
        createdAt: now,
        updatedAt: now,
        revision: 0,
        config: { ...DEFAULT_CONFIG, roles: [...DEFAULT_CONFIG.roles] },
        seats: [],
        game: null,
        terminalToken: deps.newToken(),
        ladyReveal: null,
      },
      deps,
    );
  }

  /** Snapshot without any secrets-to-impersonate (dev panel). Roles are still included. */
  toDevSnapshot(): Omit<RoomSnapshot, 'hostToken' | 'terminalToken'> {
    const { hostToken: _h, terminalToken: _t, ...rest } = this.toSnapshot();
    return rest;
  }

  toSnapshot(): RoomSnapshot {
    return {
      version: 1,
      code: this.code,
      hostToken: this.hostToken,
      createdAt: this.createdAt,
      updatedAt: this.updatedAt,
      revision: this.revision,
      config: this.config,
      seats: this.seats,
      game: this.game,
      terminalToken: this.terminalToken,
      ladyReveal: this.ladyReveal,
    };
  }

  private touch(): void {
    this.updatedAt = this.deps.now();
    this.revision++;
  }

  /** Presence changes also bump the revision so clients can discard stale pushes. */
  private bump(): void {
    this.revision++;
  }

  // ───────────── presence ─────────────

  hostConnected(): void {
    this.hostSockets++;
    this.bump();
  }
  hostDisconnected(): void {
    this.hostSockets = Math.max(0, this.hostSockets - 1);
    this.bump();
  }
  terminalConnected(): void {
    this.terminalSockets++;
    this.bump();
  }
  terminalDisconnected(): void {
    this.terminalSockets = Math.max(0, this.terminalSockets - 1);
    this.bump();
  }
  get isTerminalConnected(): boolean {
    return this.terminalSockets > 0;
  }
  get isHostConnected(): boolean {
    return this.hostSockets > 0;
  }
  /** True if the laptop or the secret phone is attached. */
  get hasConnections(): boolean {
    return this.hostSockets > 0 || this.terminalSockets > 0;
  }

  // ───────────── sessions ─────────────

  checkHostToken(token: string): boolean {
    return token === this.hostToken;
  }

  seat(id: PlayerId): SeatRecord | undefined {
    return this.seats.find((s) => s.id === id);
  }

  // ───────────── lobby (host) ─────────────

  updateConfig(patch: Partial<LobbyConfig>): RoomResult<null> {
    if (this.game) return fail('GAME_IN_PROGRESS', 'Settings are locked during a game.');
    this.config = { ...this.config, ...patch };
    if (patch.roles) this.config.roles = validateSetup({ ...this.setupInput() }).roles;
    this.touch();
    return done(null);
  }

  reorderSeats(order: PlayerId[]): RoomResult<null> {
    if (this.game) return fail('GAME_IN_PROGRESS', 'Seats are locked during a game.');
    const ids = new Set(order);
    if (
      ids.size !== this.seats.length ||
      order.length !== this.seats.length ||
      !this.seats.every((s) => ids.has(s.id))
    ) {
      return fail('INVALID_SEATS', 'Seat order must list every player exactly once.');
    }
    this.seats = order.map((id) => this.seat(id)!);
    this.touch();
    return done(null);
  }

  // ───────────── players without devices ─────────────

  private nameError(name: string, exceptId?: PlayerId): RoomResult<never> | null {
    if (this.seats.some((s) => s.id !== exceptId && s.name.toLowerCase() === name.toLowerCase())) {
      return fail('NAME_TAKEN', `"${name}" is already at the table.`);
    }
    return null;
  }

  addPlayer(rawName: string): RoomResult<{ playerId: PlayerId }> {
    if (this.game) return fail('GAME_IN_PROGRESS', 'Add players before the game starts.');
    if (this.seats.length >= MAX_PLAYERS)
      return fail('ROOM_FULL', 'The table is full (10 players).');
    const name = rawName.trim();
    const bad = this.nameError(name);
    if (bad) return bad;
    const seat: SeatRecord = { id: this.deps.newPlayerId(), name };
    this.seats.push(seat);
    this.touch();
    return done({ playerId: seat.id });
  }

  renamePlayer(playerId: PlayerId, rawName: string): RoomResult<null> {
    if (this.game) return fail('GAME_IN_PROGRESS', 'Names are locked during a game.');
    const seat = this.seat(playerId);
    if (!seat) return fail('NOT_IN_ROOM', 'No such player.');
    const name = rawName.trim();
    const bad = this.nameError(name, playerId);
    if (bad) return bad;
    seat.name = name;
    this.touch();
    return done(null);
  }

  /** Laptop takes a PUBLIC action for a player (team proposal). */
  actAs(playerId: PlayerId, action: Action): RoomResult<null> {
    if (!PUBLIC_ACTIONS.has(action.type)) {
      return fail('NOT_AUTHORIZED', 'Secret actions must be taken on the secret phone.');
    }
    if (!this.seat(playerId)) return fail('NOT_IN_ROOM', 'No such player.');
    return this.act(playerId, action);
  }

  /**
   * Records everyone's thumbs in one step: either all votes count or none do, so a lost
   * connection can never leave a half-recorded vote.
   */
  recordVotes(votes: { playerId: PlayerId; approve: boolean }[]): RoomResult<null> {
    if (!this.game) return fail('NO_GAME', 'No game is running.');
    const ids = new Set(votes.map((v) => v.playerId));
    if (ids.size !== votes.length || votes.length !== this.seats.length) {
      return fail('INVALID_SEATS', 'The vote must list every player exactly once.');
    }
    let game = this.game;
    for (const { playerId, approve } of votes) {
      const r = applyAction(game, playerId, { type: 'CAST_VOTE', approve });
      if (r.ok) game = r.value;
      // Games saved by an older version may hold some votes already: keep those.
      else if (r.error.code !== 'ALREADY_VOTED') return fail(r.error.code, r.error.message);
    }
    this.game = game;
    this.touch();
    return done(null);
  }

  // ───────────── the secret phone ─────────────

  checkTerminalToken(token: string): boolean {
    return token === this.terminalToken;
  }

  /** Who must hold the secret phone now (from the shared pass-around flow), or null. */
  private currentHandoff(): { task: Handoff['task']; holderId: PlayerId; named: boolean } | null {
    if (!this.game) return null;
    const step = nextStep(this.game, {
      handoff: this.terminalHolder,
      narrated: true, // the laptop runs the classic narration itself
      ladyReveal: this.ladyReveal,
      voteMode: 'tally', // votes are recorded on the laptop
    });
    return step.kind === 'private'
      ? { task: step.task, holderId: step.holderId, named: step.named }
      : null;
  }

  private isUnlocked(h: { holderId: PlayerId } | null): boolean {
    return !!h && this.terminalHolder === h.holderId;
  }

  publicHandoff(): Handoff | null {
    const h = this.currentHandoff();
    if (!h) return null;
    return { task: h.task, holderId: h.named ? h.holderId : null, unlocked: this.isUnlocked(h) };
  }

  terminalUnlock(): RoomResult<null> {
    const h = this.currentHandoff();
    if (!h) return fail('WRONG_PHASE', 'Nobody needs the secret phone right now.');
    this.terminalHolder = h.holderId;
    this.bump();
    return done(null);
  }

  terminalAct(action: Action): RoomResult<null> {
    const h = this.currentHandoff();
    if (!h || !this.isUnlocked(h)) return fail('NOT_UNLOCKED', 'Press "I am …" first.');
    if (h.task === 'lady-result' || TASK_ACTION[h.task] !== action.type) {
      return fail('NOT_AUTHORIZED', 'That action is not allowed on this screen.');
    }
    const r = this.act(h.holderId, action);
    if (!r.ok) return r;
    if (action.type === 'LADY_EXAMINE') {
      this.ladyReveal = { examinerId: h.holderId, targetId: action.targetId };
      // Keep the phone unlocked so the examiner sees the result.
    } else {
      this.terminalHolder = null;
    }
    return r;
  }

  /** Finish the Lady result screen, or hide the current private screen. */
  terminalDone(): RoomResult<null> {
    const h = this.currentHandoff();
    if (h?.task === 'lady-result' && this.isUnlocked(h)) this.ladyReveal = null;
    this.terminalHolder = null;
    this.touch();
    return done(null);
  }

  terminalState(): TerminalState {
    const h = this.currentHandoff();
    const unlocked = this.isUnlocked(h);
    const g = this.game;
    return {
      roomCode: this.code,
      revision: this.revision,
      status: g ? 'in-game' : 'lobby',
      players: this.seats.map((s) => ({ id: s.id, name: s.name })),
      phase: g ? g.phase : null,
      handoff: h
        ? {
            task: h.task,
            holderId: h.named ? h.holderId : null,
            holderName: h.named ? (this.seat(h.holderId)?.name ?? null) : null,
            unlocked,
          }
        : null,
      view: g && h && unlocked ? getPlayerView(g, h.holderId) : null,
      legal: g && h && unlocked ? legalActions(g, h.holderId) : [],
    };
  }

  kick(playerId: PlayerId): RoomResult<null> {
    if (this.game) return fail('GAME_IN_PROGRESS', 'Players cannot be removed during a game.');
    if (!this.seat(playerId)) return fail('NOT_IN_ROOM', 'No such player.');
    this.seats = this.seats.filter((s) => s.id !== playerId);
    this.touch();
    return done(null);
  }

  private setupInput() {
    return {
      players: this.seats.map((s) => ({ id: s.id, name: s.name })),
      roles: this.config.roles,
      ladyOfTheLake: this.config.ladyOfTheLake,
    };
  }

  start(): RoomResult<null> {
    if (this.game) return fail('GAME_IN_PROGRESS', 'A game is already running.');
    this.ladyReveal = null;
    this.terminalHolder = null;
    const r = createGame(
      {
        players: this.seats.map((s) => ({ id: s.id, name: s.name })),
        roles: this.config.roles,
        ladyOfTheLake: this.config.ladyOfTheLake,
        narrationMode: this.config.narrationMode,
        houseRules: {},
      },
      this.deps.rng(),
    );
    if (!r.ok) return fail('INVALID_SETUP', r.error.message);
    this.game = r.value;
    this.touch();
    return done(null);
  }

  // ───────────── game ─────────────

  act(actorId: PlayerId, action: Action): RoomResult<null> {
    if (!this.game) return fail('NO_GAME', 'No game is running.');
    const r = applyAction(this.game, actorId, action);
    if (!r.ok) return fail(r.error.code, r.error.message);
    this.game = r.value;
    this.touch();
    return done(null);
  }

  hostAdvance(from: Phase | undefined): RoomResult<null> {
    return this.act(HOST_ID, from ? { type: 'HOST_ADVANCE', from } : { type: 'HOST_ADVANCE' });
  }

  endGame(): RoomResult<null> {
    if (!this.game) return fail('NO_GAME', 'No game is running.');
    this.game = null;
    this.ladyReveal = null;
    this.terminalHolder = null;
    this.touch();
    return done(null);
  }

  // ───────────── views ─────────────

  lobbyState(): LobbyState {
    const validation = validateSetup(this.setupInput());
    return {
      roomCode: this.code,
      revision: this.revision,
      status: this.game ? 'in-game' : 'lobby',
      players: this.seats.map((s, seat) => ({
        id: s.id,
        name: s.name,
        seat,
      })),
      config: { ...this.config, roles: [...this.config.roles] },
      validation,
      canStart: !this.game && validation.ok,
      hostConnected: this.isHostConnected,
    };
  }

  hostState(baseUrl: string): HostState {
    return {
      lobby: this.lobbyState(),
      game: this.game
        ? {
            view: getPublicView(this.game),
            legal: legalActions(this.game, HOST_ID),
            nightScript: buildNightScript(this.game.config, this.config.narrationPace),
          }
        : null,
      table: {
        // Token in the #fragment: never sent to the server in HTTP requests or logs.
        pairUrl: `${baseUrl}/secret/${this.code}#${this.terminalToken}`,
        terminalConnected: this.isTerminalConnected,
        handoff: this.publicHandoff(),
      },
    };
  }

  summary(): RoomSummary {
    return {
      exists: true,
      roomCode: this.code,
      status: this.game ? 'in-game' : 'lobby',
      playerCount: this.seats.length,
    };
  }
}
