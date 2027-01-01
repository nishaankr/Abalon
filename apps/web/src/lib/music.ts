import {
  audioContext,
  bell,
  choir,
  drone,
  drum,
  horn,
  hz,
  noise,
  now,
  piano,
  pluck,
} from './medieval';

/**
 * Adaptive background score (original, generative — composed live, bar by bar).
 * Calm, sparse, reverb-washed piano + lute at the start of a game ("quiet afternoon at the
 * tavern"), growing darker and heavier with `intensity` (0 → 1): major → dorian → aeolian →
 * phrygian, lower register, bass drone, heartbeat then war drums, choir, dissonance.
 *
 * Bundled CC0 tracks (/placeholder/music, see CREDITS.txt there) play for the lobby, the
 * daytime, the night and under the sinister theme. Anything without a file is composed live.
 */

export type Mood =
  | 'off'
  | 'lobby'
  | 'day'
  | 'night'
  | 'sinister'
  | 'prologue'
  | 'victory'
  | 'defeat';

interface Tier {
  scale: number[]; // semitones from D
  chords: number[][]; // chord tones (semitones from D3 = MIDI 50)
}

const D3 = 50;
const TIERS: Tier[] = [
  // 0 — calm: D major with added 9ths (warm, open)
  {
    scale: [0, 2, 4, 7, 9, 11],
    chords: [
      [0, 4, 7, 14],
      [-3, 2, 9, 14],
      [-5, 2, 7, 11],
      [-3, 4, 9, 12],
    ],
  },
  // 1 — wistful: D dorian
  {
    scale: [0, 2, 3, 5, 7, 9, 10],
    chords: [
      [0, 3, 7, 14],
      [-2, 5, 10, 14],
      [-5, 2, 7, 10],
      [-3, 4, 9, 12],
    ],
  },
  // 2 — uneasy: D aeolian
  {
    scale: [0, 2, 3, 5, 7, 8, 10],
    chords: [
      [0, 3, 7, 12],
      [-4, 3, 8, 12],
      [-7, 2, 5, 10],
      [-5, 1, 4, 9],
    ],
  },
  // 3 — dark: D phrygian with a raised 3rd sting
  {
    scale: [0, 1, 3, 5, 7, 8, 10],
    chords: [
      [0, 3, 7, 12],
      [1, 5, 8, 13],
      [-4, 3, 8, 11],
      [-5, 1, 4, 10],
    ],
  },
];

let mood: Mood = 'off';
let intensity = 0;
let timer: ReturnType<typeof setTimeout> | null = null;
let bar = 0;
let nextBarAt = 0;
let volume = 1;
let duck = 1;
let moodBar = 0; // bars since the mood started

/** Lower the music while the narrator speaks. */
export function setMusicDuck(on: boolean): void {
  duck = on ? 0.35 : 1;
  updateTracks(600);
}

export function setMusic(next: Mood, level = intensity): void {
  intensity = Math.max(0, Math.min(1, level));
  if (next !== mood) moodBar = 0;
  mood = next;
  void findTracks().then(apply);
}

function apply(): void {
  updateTracks(2500);
  // The sinister theme is composed live on top of its track.
  if (mood === 'off' || (trackFor(mood, intensity) && mood !== 'sinister')) stopLoop();
  else startLoop();
}

export function setMusicVolume(v: number): void {
  volume = v;
  updateTracks(100);
}

/* ───────────── generative score ───────────── */

function startLoop(): void {
  if (timer) return;
  const ac = audioContext();
  if (!ac) return;
  nextBarAt = now(ac) + 0.1;
  const loop = () => {
    const ac2 = audioContext();
    if (!ac2 || mood === 'off') return stopLoop();
    // Schedule bars up to ~1.5s ahead.
    while (nextBarAt < ac2.currentTime + 1.5) {
      nextBarAt += playBar(ac2, nextBarAt);
      bar++;
      moodBar++;
    }
    timer = setTimeout(loop, 400);
  };
  loop();
}

function stopLoop(): void {
  if (timer) clearTimeout(timer);
  timer = null;
}

const rand = (n: number) => Math.floor(Math.random() * n);
const chance = (p: number) => Math.random() < p;

/** Plays one bar starting at time t. Returns its duration in seconds. */
function playBar(ac: AudioContext, t: number): number {
  const v = volume * duck;
  if (mood === 'night') return nightBar(ac, t, v);
  if (mood === 'sinister') return sinisterBar(ac, t, v);
  if (mood === 'prologue') return prologueBar(ac, t, v);
  if (mood === 'victory') return victoryBar(ac, t, v);
  if (mood === 'defeat') return defeatBar(ac, t, v);

  const x = intensity;
  const tierIdx = x < 0.25 ? 0 : x < 0.5 ? 1 : x < 0.75 ? 2 : 3;
  const tier = TIERS[tierIdx]!;
  const bpm = 58 + x * 34;
  const beat = 60 / bpm;
  const len = beat * 4;
  const chord = tier.chords[bar % tier.chords.length]!;
  const register = x > 0.6 ? -12 : 0;

  // Piano chord: soft and rolled when calm, struck and low when dark.
  chord.forEach((n, i) =>
    piano(ac, hz(D3 + n + register), t + (x < 0.5 ? i * 0.06 : 0), {
      vol: (0.05 + x * 0.04) * v,
      dur: len * 1.4,
      pan: -0.3 + i * 0.2,
    }),
  );

  // Sparse melody: few, high, gentle notes when calm; a restless low ostinato when dark.
  const notes = x < 0.5 ? 1 + rand(3) : 4;
  for (let i = 0; i < notes; i++) {
    if (x < 0.5 && !chance(0.75)) continue;
    const deg = tier.scale[rand(tier.scale.length)]!;
    const oct = x < 0.5 ? 24 : 12;
    const at = x < 0.5 ? t + beat * (rand(8) / 2) : t + beat * i;
    piano(ac, hz(D3 + deg + oct + register), at, {
      vol: (0.07 - x * 0.02) * v,
      dur: x < 0.5 ? 4 : 1.6,
      pan: Math.random() - 0.5,
      send: 0.85,
    });
  }

  // Tavern lute arpeggios (fade out as things darken).
  if (x < 0.55 && chance(0.55)) {
    const lutVol = 0.1 * (1 - x / 0.55) * v;
    chord.forEach((n, i) =>
      pluck(ac, hz(D3 + n + 12), t + beat * 2 + i * beat * 0.5, {
        vol: lutVol,
        decay: 0.995,
        pan: 0.4 - i * 0.2,
        send: 0.6,
      }),
    );
  }

  // Bass drone from midway.
  if (x >= 0.4) drone(ac, [D3 + chord[0]! - 24], t, len, (0.03 + (x - 0.4) * 0.12) * v);

  // Heartbeat, then war drums.
  if (x >= 0.55) {
    const hits = x >= 0.8 ? [0, 1, 2, 3] : [0, 2];
    for (const b of hits) {
      drum(ac, t + b * beat, {
        vol: (0.15 + x * 0.25) * v * (b === 0 ? 1 : 0.7),
        pitch: 62,
        send: 0.15,
      });
      if (x < 0.8) drum(ac, t + b * beat + 0.22, { vol: 0.1 * v, pitch: 55, send: 0.15 });
    }
  }

  // Choir swells every other bar when dark.
  if (x >= 0.65 && bar % 2 === 0)
    choir(
      ac,
      chord.slice(0, 3).map((n) => D3 + n),
      t,
      len * 2,
      (0.02 + (x - 0.65) * 0.08) * v,
    );

  // Dissonant stab and distant bell near the end.
  if (x >= 0.85 && chance(0.5))
    piano(ac, hz(D3 + chord[0]! + 1 - 12), t + beat * 3, { vol: 0.06 * v, dur: 2 });
  if (x >= 0.7 && bar % 4 === 3) bell(ac, hz(38), t + beat * 3, { vol: 0.12 * v, decay: 5 });

  return len;
}

function nightBar(ac: AudioContext, t: number, v: number): number {
  const len = 6;
  noise(ac, t, len, { freq: 380 + rand(200), q: 5, vol: 0.04 * v, attack: 2.5, send: 0.9 });
  if (chance(0.7))
    bell(ac, hz(D3 + 36 + [0, 3, 7, 10][rand(4)]!), t + rand(4), { vol: 0.03 * v, decay: 3.5 });
  if (bar % 2 === 0) piano(ac, hz(D3 - 12), t, { vol: 0.04 * v, dur: 6 });
  return len;
}

/**
 * Sinister: evil is close. A slow music-box figure circling a tritone, over a two-note bass
 * that never resolves, with a heartbeat and a far-off bell.
 */
const CREEP = [12, 15, 18, 13, 12, 8, 6, 1];
function sinisterBar(ac: AudioContext, t: number, v: number): number {
  const beat = 60 / 52;
  const n = moodBar;
  const low = n % 4 < 2 ? 0 : 1;
  drone(ac, [D3 - 24 + low, D3 - 17 + low], t, beat * 4, 0.035 * v);
  for (let i = 0; i < 4; i++) {
    const note = CREEP[(n * 4 + i) % CREEP.length]!;
    if (n % 4 === 3 && i > 1) continue; // leave a hole; silence is scarier
    piano(ac, hz(D3 + 12 + note), t + i * beat, {
      vol: 0.04 * v,
      dur: 2.6,
      pan: i % 2 ? 0.35 : -0.35,
      send: 0.95,
    });
  }
  drum(ac, t, { vol: 0.16 * v, pitch: 48, send: 0.35 });
  drum(ac, t + 0.3, { vol: 0.1 * v, pitch: 44, send: 0.35 });
  if (n % 4 === 1) choir(ac, [D3 - 12, D3 - 6, D3], t, beat * 7, 0.014 * v);
  if (n % 8 === 7) bell(ac, hz(D3 - 11), t + beat * 2, { vol: 0.07 * v, decay: 6 });
  return beat * 4;
}

/** Prologue: a brooding, slowly thickening dirge under the storyteller. */
function prologueBar(ac: AudioContext, t: number, v: number): number {
  const len = 5;
  const n = moodBar;
  noise(ac, t, len, { freq: 260 + rand(120), q: 4, vol: 0.035 * v, attack: 2, send: 0.9 });
  drone(ac, [D3 - 24, D3 - 12], t, len, (0.035 + Math.min(n, 8) * 0.004) * v);
  const line = [0, -2, -4, -5, -7, -5, -4, 1];
  piano(ac, hz(D3 + line[n % line.length]!), t + 0.2, { vol: 0.05 * v, dur: 5, send: 0.9 });
  if (n % 2 === 1)
    choir(ac, [D3 - 12, D3 - 9, D3 - 5], t, len * 1.6, (0.015 + Math.min(n, 8) * 0.003) * v);
  if (n >= 3) drum(ac, t, { vol: 0.12 * v, pitch: 50, send: 0.5 });
  if (n >= 3) drum(ac, t + 0.28, { vol: 0.08 * v, pitch: 45, send: 0.5 });
  if (n % 3 === 2) bell(ac, hz(38), t + 2.5, { vol: 0.1 * v, decay: 6 });
  return len;
}

/** Victory: a proud anthem — horn melody, rolled chords, timpani, bells, lute. */
const ANTHEM = [
  { chord: [0, 4, 7], tune: [0, 4, 7, 7] },
  { chord: [5, 9, 12], tune: [9, 7, 5, 4] },
  { chord: [-3, 4, 9], tune: [4, 7, 12, 11] },
  { chord: [-5, 2, 7], tune: [9, 7, 2, 4] },
  { chord: [0, 4, 7], tune: [0, 4, 7, 12] },
  { chord: [5, 9, 12], tune: [14, 12, 9, 12] },
  { chord: [7, 11, 14], tune: [11, 9, 7, 11] },
  { chord: [0, 4, 7], tune: [12, 12, 12, 12] },
];
function victoryBar(ac: AudioContext, t: number, v: number): number {
  const beat = 60 / 80;
  const b = ANTHEM[moodBar % ANTHEM.length]!;
  const last = moodBar % ANTHEM.length === ANTHEM.length - 1;
  b.chord.forEach((n, i) =>
    piano(ac, hz(D3 + n + 12), t + i * 0.05, { vol: 0.06 * v, dur: beat * 4.5 }),
  );
  drone(ac, [D3 + b.chord[0]! - 12], t, beat * 4, 0.03 * v);
  if (last) horn(ac, hz(D3 + 24), t, beat * 3.6, 0.12 * v);
  else b.tune.forEach((n, i) => horn(ac, hz(D3 + 12 + n), t + i * beat, beat * 0.9, 0.1 * v));
  b.chord.forEach((n, i) => pluck(ac, hz(D3 + n + 24), t + beat * 2 + i * 0.12, { vol: 0.07 * v }));
  for (const k of [0, 2]) drum(ac, t + k * beat, { vol: 0.28 * v, pitch: 70, send: 0.25 });
  drum(ac, t + 3.5 * beat, { vol: 0.15 * v, pitch: 70, send: 0.25 });
  if (moodBar % 2 === 0) bell(ac, hz(D3 + 24 + b.chord[0]!), t, { vol: 0.07 * v, decay: 3 });
  return beat * 4;
}

/** Defeat: the fall of Camelot — a slow funeral march in D minor. */
const LAMENT = [
  { chord: [0, 3, 7], tune: [7, 5, 3, 2] },
  { chord: [-4, 0, 3], tune: [3, 2, 0, -2] },
  { chord: [-7, -4, 0], tune: [0, -2, -4, -5] },
  { chord: [-5, -2, 1], tune: [-4, -5, -2, 0] },
];
function defeatBar(ac: AudioContext, t: number, v: number): number {
  const beat = 60 / 48;
  const b = LAMENT[moodBar % LAMENT.length]!;
  drone(ac, [D3 - 24, D3 - 24 + b.chord[0]!], t, beat * 4, 0.06 * v);
  choir(
    ac,
    b.chord.map((n) => D3 + n),
    t,
    beat * 4.2,
    0.03 * v,
  );
  b.tune.forEach((n, i) =>
    piano(ac, hz(D3 + 12 + n), t + i * beat, { vol: 0.06 * v, dur: beat * 1.8, send: 0.8 }),
  );
  // "Dum … dum-dum" march.
  drum(ac, t, { vol: 0.4 * v, pitch: 48, send: 0.4 });
  drum(ac, t + beat * 2, { vol: 0.3 * v, pitch: 48, send: 0.4 });
  drum(ac, t + beat * 2.5, { vol: 0.22 * v, pitch: 44, send: 0.4 });
  if (moodBar % 2 === 0) bell(ac, hz(38), t, { vol: 0.14 * v, decay: 7 });
  return beat * 4;
}

/* ───────────── bundled tracks (crossfaded) ───────────── */

const TRACKS = ['lobby', 'calm', 'tense', 'night', 'sinister'] as const;
type Track = (typeof TRACKS)[number];
const players = new Map<Track, HTMLAudioElement>();
let search: Promise<void> | null = null;

/** Finds which tracks exist (once). A missing one is simply composed live instead. */
function findTracks(): Promise<void> {
  search ??= Promise.all(
    TRACKS.map(async (name) => {
      const url = `${import.meta.env.BASE_URL}placeholder/music/${name}.m4a`;
      try {
        const r = await fetch(url, { method: 'HEAD' });
        if (!r.ok || !(r.headers.get('content-type') ?? '').includes('audio')) return;
        const a = new Audio(url);
        a.loop = true;
        a.preload = 'none';
        a.volume = 0;
        players.set(name, a);
      } catch {
        /* missing: fine */
      }
    }),
  ).then(() => undefined);
  return search;
}

function trackFor(m: Mood, x: number): Track | null {
  const want: Track | null =
    m === 'lobby' || m === 'night' || m === 'sinister'
      ? m
      : m === 'day'
        ? x < 0.45
          ? 'calm'
          : 'tense'
        : null;
  return want && players.has(want) ? want : null;
}

function updateTracks(ms: number): void {
  const pick = trackFor(mood, intensity);
  for (const [name, el] of players) {
    const want = name === pick ? 0.5 * volume * duck : 0;
    if (want > 0 && el.paused)
      // Browsers block sound before the first tap: try again then.
      el.play().catch(() =>
        addEventListener('pointerdown', () => updateTracks(ms), { once: true }),
      );
    if (want > 0 || !el.paused) fade(el, want, ms);
  }
}

const fading = new WeakMap<HTMLAudioElement, ReturnType<typeof setInterval>>();
function fade(el: HTMLAudioElement, to: number, ms: number): void {
  clearInterval(fading.get(el));
  const from = el.volume;
  const count = Math.max(1, Math.round(ms / 50));
  let i = 0;
  const id = setInterval(() => {
    i++;
    el.volume = Math.max(0, Math.min(1, from + ((to - from) * i) / count));
    if (i < count) return;
    clearInterval(id);
    if (to === 0) el.pause();
  }, 50);
  fading.set(el, id);
}

/**
 * How close the game is to its climax, 0 (fresh start) → 1 (assassination).
 * Pure function of public info, so the laptop can compute it.
 */
export function gameIntensity(v: {
  phase: string;
  round: number;
  rejectCount: number;
  quests: { status: string }[];
}): number {
  if (v.phase === 'ASSASSINATION') return 0.95;
  const s = v.quests.filter((q) => q.status === 'success').length;
  const f = v.quests.filter((q) => q.status === 'fail').length;
  let x = (v.round / 4) * 0.3; // later quests
  x += (Math.max(s, f) / 3) * 0.3; // someone close to winning
  if (s === 2 && f === 2) x += 0.3; // final quest decides everything
  if (f > s) x += 0.05; // evil ahead
  x += Math.min(4, v.rejectCount) * 0.05; // deadlock pressure
  return Math.max(0, Math.min(0.9, x));
}

/**
 * Which music fits this moment. Public info only, so it can never leak a secret. The sinister
 * theme plays whenever evil is close, and now and then in the middle of a game for unease.
 */
export function musicFor(v: {
  phase: string;
  round: number;
  proposalNumber: number;
  rejectCount: number;
  quests: { status: string }[];
  questReveal?: { result: string } | null;
}): Mood {
  if (v.phase === 'NIGHT') return 'night';
  if (v.phase === 'ASSASSINATION') return 'sinister';
  if (v.phase === 'QUEST_RESULT') return v.questReveal?.result === 'fail' ? 'sinister' : 'day';
  if (v.rejectCount >= 4) return 'sinister';
  const fails = v.quests.filter((q) => q.status === 'fail').length;
  if (fails === 2 && v.phase === 'QUEST') return 'sinister';
  if (v.round >= 1 && (v.round * 2 + v.proposalNumber) % 5 === 0) return 'sinister';
  return 'day';
}
