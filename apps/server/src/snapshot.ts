import { mkdirSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { RoomSnapshot } from './room';

/**
 * Persists each room as `<dir>/<CODE>.json` after every mutation (atomic write via rename),
 * so a server restart resumes games. `dir = null` disables persistence (tests).
 */
export class SnapshotStore {
  constructor(private readonly dir: string | null) {
    if (dir) mkdirSync(dir, { recursive: true });
  }

  save(snapshot: RoomSnapshot): void {
    if (!this.dir) return;
    const file = join(this.dir, `${snapshot.code}.json`);
    const tmp = `${file}.${process.pid}.tmp`;
    writeFileSync(tmp, JSON.stringify(snapshot));
    renameSync(tmp, file);
  }

  remove(code: string): void {
    if (!this.dir) return;
    rmSync(join(this.dir, `${code}.json`), { force: true });
  }

  loadAll(): RoomSnapshot[] {
    if (!this.dir) return [];
    const out: RoomSnapshot[] = [];
    for (const f of readdirSync(this.dir)) {
      if (!/^[A-Z]{4}\.json$/.test(f)) continue;
      try {
        const snap = JSON.parse(readFileSync(join(this.dir, f), 'utf8')) as RoomSnapshot;
        if (snap.version === 1 && typeof snap.code === 'string' && Array.isArray(snap.seats))
          out.push(snap);
      } catch {
        console.warn(`[avalon] skipping unreadable snapshot ${f}`);
      }
    }
    return out;
  }
}
