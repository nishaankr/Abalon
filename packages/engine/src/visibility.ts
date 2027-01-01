import { sideOf } from './config';
import type { Player, PlayerId, Role } from './types';

/**
 * How another player appears to the viewer during the night.
 * - `evil`: viewer knows this player is on the Evil side (never which role).
 * - `merlin-or-morgana`: Percival's unlabeled candidate when Morgana is in play.
 * - `merlin`: Percival's sight when Morgana is not in play.
 */
export type Appearance = 'evil' | 'merlin-or-morgana' | 'merlin';

export interface KnownPlayer {
  playerId: PlayerId;
  appearsAs: Appearance;
}

/** True if a player with `viewerRole` sees `target` as evil at night. */
function evilSees(viewerRole: Role, targetRole: Role): boolean {
  if (sideOf(targetRole) !== 'evil') return false;
  if (viewerRole === 'merlin') return targetRole !== 'mordred';
  if (viewerRole === 'oberon') return false;
  if (sideOf(viewerRole) === 'evil') return targetRole !== 'oberon';
  return false;
}

/** Night knowledge for `viewer`, sorted by seat. Never includes the viewer. */
export function nightKnowledge(players: readonly Player[], viewerId: PlayerId): KnownPlayer[] {
  const viewer = players.find((p) => p.id === viewerId);
  if (!viewer) return [];
  const others = players.filter((p) => p.id !== viewerId).sort((a, b) => a.seat - b.seat);

  if (viewer.role === 'percival') {
    const morganaInPlay = players.some((p) => p.role === 'morgana');
    return others
      .filter((p) => p.role === 'merlin' || p.role === 'morgana')
      .map((p) => ({
        playerId: p.id,
        appearsAs: morganaInPlay ? ('merlin-or-morgana' as const) : ('merlin' as const),
      }));
  }

  return others
    .filter((p) => evilSees(viewer.role, p.role))
    .map((p) => ({ playerId: p.id, appearsAs: 'evil' as const }));
}
