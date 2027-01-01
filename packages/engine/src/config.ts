import type { GameConfig, Role, Side, SpecialRole } from './types';
import { EVIL_ROLES, HOST_ID } from './types';

export const MIN_PLAYERS = 5;
export const MAX_PLAYERS = 10;
export const MAX_REJECTIONS = 5;
export const QUESTS_TO_WIN = 3;

/** Good and evil players per table size. */
export const TEAM_SPLIT: Readonly<Record<number, { good: number; evil: number }>> = {
  5: { good: 3, evil: 2 },
  6: { good: 4, evil: 2 },
  7: { good: 4, evil: 3 },
  8: { good: 5, evil: 3 },
  9: { good: 6, evil: 3 },
  10: { good: 6, evil: 4 },
};

/** Team size for each quest. */
export const QUEST_SIZES: Readonly<Record<number, readonly number[]>> = {
  5: [2, 3, 2, 3, 3],
  6: [2, 3, 4, 3, 4],
  7: [2, 3, 3, 4, 4],
  8: [3, 4, 4, 5, 5],
  9: [3, 4, 4, 5, 5],
  10: [3, 4, 4, 5, 5],
};

/** Quest indices (0-based) after which Lady of the Lake is used: after Q2, Q3, Q4. */
export const LADY_AFTER_QUESTS: readonly number[] = [1, 2, 3];

export function sideOf(role: Role): Side {
  return EVIL_ROLES.includes(role) ? 'evil' : 'good';
}

export function questSize(playerCount: number, questIndex: number): number {
  const sizes = QUEST_SIZES[playerCount];
  const size = sizes?.[questIndex];
  if (size === undefined) throw new RangeError(`No quest ${questIndex} for ${playerCount} players`);
  return size;
}

/** With 7+ players, Quest 4 needs two Fail cards to fail. */
export function failsRequired(playerCount: number, questIndex: number): number {
  return playerCount >= 7 && questIndex === 3 ? 2 : 1;
}

export type SetupIssueCode =
  | 'PLAYER_COUNT'
  | 'EMPTY_NAME'
  | 'DUPLICATE_NAME'
  | 'DUPLICATE_ID'
  | 'RESERVED_ID'
  | 'TOO_MANY_EVIL_ROLES'
  | 'PERCIVAL_WITHOUT_MERLIN'
  | 'DUPLICATE_ROLE'
  | 'MORGANA_WITHOUT_PERCIVAL'
  | 'MORDRED_WITHOUT_MERLIN'
  | 'LADY_RECOMMENDED_7_PLUS'
  | 'MERLIN_ASSASSIN_COUPLED';

export interface SetupIssue {
  code: SetupIssueCode;
  message: string;
}

export interface SetupValidation {
  ok: boolean;
  errors: SetupIssue[];
  /** Non-blocking: show to the user, allow Start. */
  warnings: SetupIssue[];
  /** Roles after Merlin⇔Assassin coupling and de-duplication, in canonical order. */
  roles: SpecialRole[];
  /** The full multiset of roles that will be dealt (special + fillers). Empty if invalid count. */
  deck: Role[];
}

const CANONICAL_ORDER: readonly SpecialRole[] = [
  'merlin',
  'percival',
  'assassin',
  'morgana',
  'mordred',
  'oberon',
];

/** Merlin and the Assassin are mandatory together: enabling either enables both. */
export function normalizeRoles(roles: readonly SpecialRole[]): SpecialRole[] {
  const set = new Set(roles);
  if (set.has('merlin') || set.has('assassin')) {
    set.add('merlin');
    set.add('assassin');
  }
  return CANONICAL_ORDER.filter((r) => set.has(r));
}

/**
 * UI helper for role toggles. Turning Merlin or the Assassin on/off toggles both.
 * Returns the new normalized role list.
 */
export function toggleRole(
  roles: readonly SpecialRole[],
  role: SpecialRole,
  enabled: boolean,
): SpecialRole[] {
  const set = new Set(roles);
  const coupled: SpecialRole[] =
    role === 'merlin' || role === 'assassin' ? ['merlin', 'assassin'] : [role];
  for (const r of coupled) {
    if (enabled) set.add(r);
    else set.delete(r);
  }
  return CANONICAL_ORDER.filter((r) => set.has(r));
}

/** Builds the dealt deck: special roles plus Loyal Servant / Minion fillers. */
export function buildDeck(playerCount: number, roles: readonly SpecialRole[]): Role[] {
  const split = TEAM_SPLIT[playerCount];
  if (!split) return [];
  const special = normalizeRoles(roles);
  const good = special.filter((r) => sideOf(r) === 'good');
  const evil = special.filter((r) => sideOf(r) === 'evil');
  const deck: Role[] = [...good];
  for (let i = good.length; i < split.good; i++) deck.push('loyal');
  deck.push(...evil);
  for (let i = evil.length; i < split.evil; i++) deck.push('minion');
  return deck;
}

export interface SetupInput {
  players: readonly { id: string; name: string }[];
  roles: readonly SpecialRole[];
  ladyOfTheLake: boolean;
}

/** Live validation for the setup/lobby screen. */
export function validateSetup(input: SetupInput): SetupValidation {
  const errors: SetupIssue[] = [];
  const warnings: SetupIssue[] = [];
  const n = input.players.length;

  if (n < MIN_PLAYERS || n > MAX_PLAYERS) {
    errors.push({
      code: 'PLAYER_COUNT',
      message: `Abalon needs ${MIN_PLAYERS}–${MAX_PLAYERS} players (currently ${n}).`,
    });
  }

  const ids = new Set<string>();
  const names = new Set<string>();
  for (const p of input.players) {
    const name = p.name.trim();
    if (name.length === 0) {
      errors.push({ code: 'EMPTY_NAME', message: 'Every player needs a name.' });
    } else if (names.has(name.toLowerCase())) {
      errors.push({ code: 'DUPLICATE_NAME', message: `Two players are called "${name}".` });
    }
    names.add(name.toLowerCase());
    if (ids.has(p.id))
      errors.push({ code: 'DUPLICATE_ID', message: `Duplicate player id ${p.id}.` });
    ids.add(p.id);
    if (p.id === HOST_ID) {
      errors.push({ code: 'RESERVED_ID', message: `Player id ${HOST_ID} is reserved.` });
    }
  }

  if (new Set(input.roles).size !== input.roles.length) {
    errors.push({ code: 'DUPLICATE_ROLE', message: 'Each special role can only be used once.' });
  }

  const roles = normalizeRoles(input.roles);
  const raw = new Set(input.roles);
  if (raw.has('merlin') !== raw.has('assassin')) {
    warnings.push({
      code: 'MERLIN_ASSASSIN_COUPLED',
      message: 'Merlin and the Assassin always play together; both are enabled.',
    });
  }

  if (roles.includes('percival') && !roles.includes('merlin')) {
    errors.push({ code: 'PERCIVAL_WITHOUT_MERLIN', message: 'Percival needs Merlin in the game.' });
  }

  const split = TEAM_SPLIT[n];
  if (split) {
    const evilSpecials = roles.filter((r) => sideOf(r) === 'evil').length;
    if (evilSpecials > split.evil) {
      errors.push({
        code: 'TOO_MANY_EVIL_ROLES',
        message: `${n} players have only ${split.evil} evil slots, but ${evilSpecials} special evil roles are enabled.`,
      });
    }
  }

  if (roles.includes('morgana') && !roles.includes('percival')) {
    warnings.push({
      code: 'MORGANA_WITHOUT_PERCIVAL',
      message: 'Morgana has no effect without Percival.',
    });
  }
  if (roles.includes('mordred') && !roles.includes('merlin')) {
    warnings.push({
      code: 'MORDRED_WITHOUT_MERLIN',
      message: 'Mordred has no effect without Merlin.',
    });
  }
  if (input.ladyOfTheLake && n < 7) {
    warnings.push({
      code: 'LADY_RECOMMENDED_7_PLUS',
      message: 'Lady of the Lake is recommended for 7 or more players.',
    });
  }

  return {
    ok: errors.length === 0,
    errors,
    warnings,
    roles,
    deck: errors.length === 0 ? buildDeck(n, roles) : [],
  };
}

export function validateConfig(config: GameConfig): SetupValidation {
  return validateSetup(config);
}

/** A team needs a strict majority of all players; a tie rejects it. */
export function voteApproves(approvals: number, playerCount: number): boolean {
  return approvals * 2 > playerCount;
}
