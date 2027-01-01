import { create } from 'zustand';
import { setMusicDuck } from '../lib/music';
import { setAnnouncerActive, useSound } from '../lib/sfx';
import { lineOf, type MomentId } from './lines';
import { playLine } from './playback';

/**
 * The laptop's game-master voice: a queue of lines spoken one after another
 * (custom clip → offline voice → caption only), with subtitles. The music ducks while
 * the narrator speaks.
 */
interface Caption {
  id: string;
  text: string;
  sub?: string;
}

interface AnnouncerState {
  caption: Caption | null;
  speaking: boolean;
}

export const useAnnouncer = create<AnnouncerState>(() => ({ caption: null, speaking: false }));

type Item = { moment: MomentId; sub?: string; delayMs?: number; done?: () => void };
let queue: Item[] = [];
let ctrl: AbortController | null = null;
let running = false;
let quiet: (() => void)[] = [];

async function run(): Promise<void> {
  if (running) return;
  running = true;
  while (queue.length > 0) {
    const item = queue.shift()!;
    const c = new AbortController();
    ctrl = c;
    if (item.delayMs) await new Promise((r) => setTimeout(r, item.delayMs));
    if (!c.signal.aborted) {
      const line = lineOf(item.moment);
      useAnnouncer.setState({ caption: { id: line.id, text: line.text, sub: item.sub }, speaking: true });
      setMusicDuck(true);
      if (useSound.getState().voice) await playLine(line, c.signal, () => undefined);
      else await new Promise((r) => setTimeout(r, Math.max(1800, line.text.length * 45)));
    }
    item.done?.();
  }
  useAnnouncer.setState({ speaking: false });
  setMusicDuck(false);
  running = false;
  const q = quiet;
  quiet = [];
  q.forEach((f) => f());
}

export interface AnnounceOpts {
  sub?: string;
  /** Cancel anything queued or speaking (use on phase changes). */
  replace?: boolean;
  delayMs?: number;
}

/** Speak a game-master moment. */
export function announce(moment: MomentId, opts: AnnounceOpts = {}): void {
  void announceAndWait(moment, opts);
}

/** Like announce, but resolves when the line has finished (or was skipped/cancelled). */
export function announceAndWait(moment: MomentId, opts: AnnounceOpts = {}): Promise<void> {
  if (opts.replace) stopAnnouncer();
  return new Promise((resolve) => {
    queue.push({ moment, sub: opts.sub, delayMs: opts.delayMs, done: resolve });
    void run();
  });
}

/** Resolves once nothing is queued or speaking. */
export function whenQuiet(): Promise<void> {
  if (!running && queue.length === 0) return Promise.resolve();
  return new Promise((r) => quiet.push(r));
}

export function stopAnnouncer(): void {
  const dropped = queue;
  queue = [];
  dropped.forEach((i) => i.done?.());
  ctrl?.abort();
  if ('speechSynthesis' in window) speechSynthesis.cancel();
}

export function useAnnouncerActive(active: boolean): void {
  setAnnouncerActive(active);
}

