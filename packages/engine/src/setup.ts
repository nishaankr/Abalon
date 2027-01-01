import { failsRequired, questSize, validateConfig } from './config';
import { shuffle, type Rng } from './rng';
import type { GameConfig, GameState, Player, QuestRecord, Result } from './types';
import { err, ok } from './types';

/**
 * Creates a new game: validates the config, deals roles with the injected RNG,
 * picks a random first leader and places Lady of the Lake (if enabled) with the
 * seat to the leader's right (the previous seat, since leadership passes to the next seat).
 */
export function createGame(config: GameConfig, rng: Rng): Result<GameState> {
  const validation = validateConfig(config);
  if (!validation.ok) {
    return err('INVALID_CONFIG', validation.errors.map((e) => e.message).join(' '));
  }
  const n = config.players.length;
  const deck = shuffle(rng, validation.deck);
  const players: Player[] = config.players.map((p, seat) => ({
    id: p.id,
    name: p.name.trim(),
    seat,
    role: deck[seat]!,
  }));
  const leaderIndex = rng.nextInt(n);

  const quests: QuestRecord[] = [0, 1, 2, 3, 4].map((index) => ({
    index,
    size: questSize(n, index),
    failsRequired: failsRequired(n, index),
    status: 'pending',
    team: null,
    successCount: null,
    failCount: null,
  }));

  const ladyHolder = players[(leaderIndex - 1 + n) % n]!;

  return ok({
    version: 1,
    config: {
      ...config,
      roles: validation.roles,
      players: players.map(({ id, name }) => ({ id, name })),
    },
    players,
    phase: 'NIGHT',
    round: 0,
    leaderIndex,
    rejectCount: 0,
    proposalNumber: 1,
    quests,
    currentTeam: null,
    votes: {},
    questCards: {},
    nightAcks: [],
    lady: config.ladyOfTheLake
      ? { holderId: ladyHolder.id, holderHistory: [ladyHolder.id], examinations: [] }
      : null,
    assassination: null,
    winner: null,
    winReason: null,
    timeline: [],
  });
}
