import { randomBytes, randomInt } from 'node:crypto';
import { rngFromUint32 } from '@avalon/engine';
import { ROOM_CODE_ALPHABET } from '@avalon/protocol';
import { Room, type RoomDeps } from './room';
import type { SnapshotStore } from './snapshot';

export const cryptoDeps: RoomDeps = {
  newToken: () => randomBytes(24).toString('base64url'),
  newPlayerId: () => `p_${randomBytes(6).toString('base64url')}`,
  rng: () => rngFromUint32(() => randomBytes(4).readUInt32LE(0)),
  now: () => Date.now(),
};

/** LAN host limit; rooms idle (no sockets) for longer than ROOM_IDLE_MS are pruned. */
export const MAX_ROOMS = 50;
export const ROOM_IDLE_MS = 24 * 60 * 60 * 1000;

/** In-memory room registry with snapshot persistence. Multi-room ready (for online later). */
export class RoomManager {
  private rooms = new Map<string, Room>();

  constructor(
    private readonly store: SnapshotStore,
    private readonly deps: RoomDeps = cryptoDeps,
    private readonly maxRooms: number = MAX_ROOMS,
  ) {
    // Rooms saved by the retired separate-phones mode have no pairing token: ignore them.
    for (const snap of store.loadAll())
      if (snap.terminalToken) this.rooms.set(snap.code, new Room(snap, deps, true));
  }

  get(code: string): Room | undefined {
    return this.rooms.get(code.toUpperCase());
  }

  all(): Room[] {
    return [...this.rooms.values()];
  }

  /** Returns null when the room limit is reached even after pruning idle rooms. */
  create(): Room | null {
    this.pruneIdle();
    if (this.rooms.size >= this.maxRooms) return null;
    let code: string;
    do {
      code = Array.from(
        { length: 4 },
        () => ROOM_CODE_ALPHABET[randomInt(ROOM_CODE_ALPHABET.length)],
      ).join('');
    } while (this.rooms.has(code));
    const room = Room.create(code, this.deps);
    this.rooms.set(code, room);
    this.persist(room);
    return room;
  }

  pruneIdle(): void {
    const cutoff = this.deps.now() - ROOM_IDLE_MS;
    for (const room of this.rooms.values()) {
      if (!room.hasConnections && room.updatedAt < cutoff) this.close(room.code);
    }
  }

  persist(room: Room): void {
    this.store.save(room.toSnapshot());
  }

  close(code: string): void {
    this.rooms.delete(code);
    this.store.remove(code);
  }
}
