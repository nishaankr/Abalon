import {
  applyAction,
  createGame,
  currentLeaderId,
  HOST_ID,
  seededRng,
  sideOf,
  type Action,
  type GameConfig,
  type GameState,
  type PlayerId,
  type Result,
  type Role,
  type SpecialRole,
} from '../../src';

export function unwrap<T>(r: Result<T>): T {
  if (!r.ok) throw new Error(`${r.error.code}: ${r.error.message}`);
  return r.value;
}

export const NAMES = ['Ann', 'Ben', 'Cat', 'Dan', 'Eve', 'Fay', 'Gus', 'Hal', 'Ivy', 'Jo'];

export function makeConfig(
  n: number,
  roles: SpecialRole[] = [],
  opts: Partial<Pick<GameConfig, 'ladyOfTheLake' | 'narrationMode'>> = {},
): GameConfig {
  return {
    players: NAMES.slice(0, n).map((name, i) => ({ id: `p${i}`, name })),
    roles,
    ladyOfTheLake: opts.ladyOfTheLake ?? false,
    narrationMode: opts.narrationMode ?? 'app',
    houseRules: {},
  };
}

/** Creates a game and then forces roles by seat (for deterministic scenario tests). */
export function gameWithRoles(
  roles: Role[],
  opts: { lady?: boolean; leader?: number; classic?: boolean; seed?: number } = {},
): GameState {
  const special = roles.filter((r): r is SpecialRole => r !== 'loyal' && r !== 'minion');
  const s = unwrap(
    createGame(
      makeConfig(roles.length, special, {
        ladyOfTheLake: opts.lady ?? false,
        narrationMode: opts.classic ? 'classic' : 'app',
      }),
      seededRng(opts.seed ?? 1),
    ),
  );
  s.players.forEach((p, i) => (p.role = roles[i]!));
  if (opts.leader !== undefined) {
    s.leaderIndex = opts.leader;
    if (s.lady) {
      const holder = s.players[(opts.leader - 1 + roles.length) % roles.length]!.id;
      s.lady = { holderId: holder, holderHistory: [holder], examinations: [] };
    }
  }
  return s;
}

export function act(s: GameState, actor: PlayerId, action: Action): GameState {
  return unwrap(applyAction(s, actor, action));
}

export function finishNight(s: GameState): GameState {
  for (const p of s.players) s = act(s, p.id, { type: 'ACK_ROLE' });
  return act(s, HOST_ID, { type: 'HOST_ADVANCE' });
}

/** Leader proposes `team` (or the first N seats), everyone votes `approve`, then continue. */
export function proposeAndVote(s: GameState, approve: boolean, team?: PlayerId[]): GameState {
  const size = s.quests[s.round]!.size;
  const ids = team ?? s.players.slice(0, size).map((p) => p.id);
  s = act(s, currentLeaderId(s), { type: 'PROPOSE_TEAM', playerIds: ids });
  for (const p of s.players) s = act(s, p.id, { type: 'CAST_VOTE', approve });
  return act(s, HOST_ID, { type: 'HOST_ADVANCE' });
}

/** Team plays; `evilFails` = whether evil members play Fail. Ends on QUEST_RESULT. */
export function playQuest(s: GameState, evilFails: boolean): GameState {
  for (const id of s.currentTeam!) {
    if (s.phase !== 'QUEST') break;
    if (id in s.questCards) continue;
    const p = s.players.find((x) => x.id === id)!;
    s = act(s, id, { type: 'PLAY_QUEST_CARD', success: !(evilFails && sideOf(p.role) === 'evil') });
  }
  return s;
}

/** Full round: propose seats [0..N), approve, play, continue. */
export function round(s: GameState, evilFails: boolean, team?: PlayerId[]): GameState {
  s = proposeAndVote(s, true, team);
  s = playQuest(s, evilFails);
  return act(s, HOST_ID, { type: 'HOST_ADVANCE' });
}

export function idsWhere(s: GameState, pred: (r: Role) => boolean): PlayerId[] {
  return s.players.filter((p) => pred(p.role)).map((p) => p.id);
}
