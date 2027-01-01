import { z } from 'zod';
import type { Action, Phase, SpecialRole } from '@avalon/engine';

/** Zod schemas for every client → server payload. The server never trusts unparsed input. */

const SPECIAL_ROLES = ['merlin', 'percival', 'assassin', 'morgana', 'mordred', 'oberon'] as const;
const PHASES = [
  'NIGHT',
  'TEAM_PROPOSAL',
  'TEAM_VOTE',
  'VOTE_RESULT',
  'QUEST',
  'QUEST_RESULT',
  'LADY_OF_THE_LAKE',
  'ASSASSINATION',
  'GAME_OVER',
] as const;

/** 4 letters, case-insensitive on input, normalised to upper case. No I, L or O. */
export const ROOM_CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ';
export const RoomCode = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-HJKMNP-Z]{4}$/, 'Room codes are 4 letters');

export const PlayerName = z
  .string()
  .trim()
  .min(1, 'Enter a name')
  .max(20, 'Names are at most 20 characters');

export const Token = z.string().min(16).max(128);
export const PlayerIdSchema = z.string().min(1).max(64);
export const SpecialRoleSchema = z.enum(SPECIAL_ROLES);
export const PhaseSchema = z.enum(PHASES);

export const ActionSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('ACK_ROLE') }).strict(),
  z
    .object({ type: z.literal('PROPOSE_TEAM'), playerIds: z.array(PlayerIdSchema).min(1).max(10) })
    .strict(),
  z.object({ type: z.literal('CAST_VOTE'), approve: z.boolean() }).strict(),
  z.object({ type: z.literal('PLAY_QUEST_CARD'), success: z.boolean() }).strict(),
  z.object({ type: z.literal('LADY_EXAMINE'), targetId: PlayerIdSchema }).strict(),
  z.object({ type: z.literal('ASSASSINATE'), targetId: PlayerIdSchema }).strict(),
  z.object({ type: z.literal('HOST_ADVANCE'), from: PhaseSchema.optional() }).strict(),
]);

export const LobbyConfigSchema = z
  .object({
    roles: z.array(SpecialRoleSchema).max(6),
    ladyOfTheLake: z.boolean(),
    narrationMode: z.enum(['app', 'classic']),
    narrationPace: z.enum(['slow', 'normal', 'fast']),
  })
  .strict();

export const Payloads = {
  'room:create': z.object({}).strict(),
  'host:attach': z.object({ roomCode: RoomCode, hostToken: Token }).strict(),
  'lobby:updateConfig': LobbyConfigSchema.partial().strict(),
  'lobby:reorderSeats': z.object({ playerIds: z.array(PlayerIdSchema).max(10) }).strict(),
  'lobby:kick': z.object({ playerId: PlayerIdSchema }).strict(),
  'lobby:start': z.object({}).strict(),
  'host:advance': z.object({ from: PhaseSchema.optional() }).strict(),
  'host:endGame': z.object({}).strict(),
  'host:closeRoom': z.object({}).strict(),
  'lobby:addPlayer': z.object({ name: PlayerName }).strict(),
  'lobby:renamePlayer': z.object({ playerId: PlayerIdSchema, name: PlayerName }).strict(),
  'host:actAs': z.object({ playerId: PlayerIdSchema, action: ActionSchema }).strict(),
  'host:recordVotes': z
    .object({
      votes: z
        .array(z.object({ playerId: PlayerIdSchema, approve: z.boolean() }).strict())
        .min(1)
        .max(10),
    })
    .strict(),
  'terminal:pair': z.object({ roomCode: RoomCode, terminalToken: Token }).strict(),
  'terminal:unlock': z.object({}).strict(),
  'terminal:act': z.object({ action: ActionSchema }).strict(),
  'terminal:done': z.object({}).strict(),
} as const;

export type PayloadSchemas = typeof Payloads;
export type PayloadOf<E extends keyof PayloadSchemas> = z.infer<PayloadSchemas[E]>;

// Compile-time checks that the schemas stay in sync with engine types.
type Assert<T extends true> = T;
type Same<A, B> = [A] extends [B] ? ([B] extends [A] ? true : false) : false;
export type _ActionInSync = Assert<Same<z.infer<typeof ActionSchema>, Action>>;
export type _RoleInSync = Assert<Same<z.infer<typeof SpecialRoleSchema>, SpecialRole>>;
export type _PhaseInSync = Assert<Same<z.infer<typeof PhaseSchema>, Phase>>;
