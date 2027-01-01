import { describe, expect, it } from 'vitest';
import { cryptoDeps, MAX_ROOMS, RoomManager, ROOM_IDLE_MS } from '../src/rooms';
import { SnapshotStore } from '../src/snapshot';

describe('RoomManager limits', () => {
  it('caps rooms and prunes idle, unattended rooms', () => {
    let now = 1_000_000;
    const mgr = new RoomManager(new SnapshotStore(null), { ...cryptoDeps, now: () => now });
    const first = mgr.create()!;
    first.hostConnected(); // attended rooms are never pruned
    for (let i = 1; i < MAX_ROOMS; i++) expect(mgr.create()).not.toBeNull();
    expect(mgr.create()).toBeNull();
    now += ROOM_IDLE_MS + 1;
    expect(mgr.create()).not.toBeNull();
    expect(mgr.all()).toHaveLength(2);
    expect(mgr.get(first.code)).toBe(first);
  });

  it('accepts a different cap for hosted servers', () => {
    const mgr = new RoomManager(new SnapshotStore(null), cryptoDeps, 1);
    expect(mgr.create()).not.toBeNull();
    expect(mgr.create()).toBeNull();
  });
});
