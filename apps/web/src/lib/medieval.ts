/**
 * Medieval & magical sound synthesis (WebAudio). No audio files: works offline everywhere.
 * Instruments: plucked lute/harp (Karplus–Strong), church bells (additive inharmonic partials),
 * brass horns, war drums, swords (filtered noise), magic shimmer, dark drones, choir pads,
 * all through a shared "castle hall" reverb.
 */

let ctx: AudioContext | null = null;
let master: GainNode;
let dry: GainNode;
let wet: GainNode;
let noiseBuf: AudioBuffer;

export function audioContext(): AudioContext | null {
  try {
    if (!ctx) {
      ctx = new AudioContext();
      master = ctx.createGain();
      master.gain.value = 0.8;
      master.connect(ctx.destination);
      dry = ctx.createGain();
      dry.connect(master);
      const verb = ctx.createConvolver();
      verb.buffer = hallImpulse(ctx, 2.6);
      wet = ctx.createGain();
      wet.gain.value = 0.35;
      wet.connect(verb).connect(master);
      noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    if (ctx.state === 'suspended') void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

function hallImpulse(ac: AudioContext, seconds: number): AudioBuffer {
  const len = Math.floor(ac.sampleRate * seconds);
  const buf = ac.createBuffer(2, len, ac.sampleRate);
  for (let c = 0; c < 2; c++) {
    const d = buf.getChannelData(c);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2);
  }
  return buf;
}

/** Output bus: dry + reverb send, optional stereo pan. */
export function out(ac: AudioContext, send = 0.5, pan = 0): AudioNode {
  const g = ac.createGain();
  const p = ac.createStereoPanner();
  p.pan.value = pan;
  g.connect(p);
  p.connect(dry);
  const s = ac.createGain();
  s.gain.value = send;
  p.connect(s).connect(wet);
  return g;
}

export const now = (ac: AudioContext) => ac.currentTime + 0.01;
export const hz = (midi: number) => 440 * Math.pow(2, (midi - 69) / 12);

/* ───────────── instruments ───────────── */

const ksCache = new Map<string, AudioBuffer>();
/** Karplus–Strong plucked string (lute / harp). */
export function pluck(
  ac: AudioContext,
  freq: number,
  t: number,
  opts: { vol?: number; decay?: number; bright?: number; pan?: number; send?: number } = {},
) {
  const decay = opts.decay ?? 0.996;
  const bright = opts.bright ?? 0.5;
  const key = `${freq.toFixed(1)}-${decay}-${bright}`;
  let buf = ksCache.get(key);
  if (!buf) {
    const sr = ac.sampleRate;
    const len = Math.floor(sr * 2.2);
    buf = ac.createBuffer(1, len, sr);
    const y = buf.getChannelData(0);
    const n = Math.max(2, Math.round(sr / freq));
    for (let i = 0; i < n; i++) y[i] = Math.random() * 2 - 1;
    for (let i = n; i < len; i++) {
      const a = y[i - n]!;
      const b = y[i - n + 1] ?? a;
      y[i] = decay * (bright * a + (1 - bright) * 0.5 * (a + b));
    }
    ksCache.set(key, buf);
  }
  const src = ac.createBufferSource();
  src.buffer = buf;
  const g = ac.createGain();
  g.gain.value = opts.vol ?? 0.35;
  src.connect(g).connect(out(ac, opts.send ?? 0.5, opts.pan ?? 0));
  src.start(t);
  src.stop(t + 2.2);
}

/** Bell with inharmonic partials (church bell when low, chime when high). */
export function bell(
  ac: AudioContext,
  freq: number,
  t: number,
  opts: { vol?: number; decay?: number; pan?: number } = {},
) {
  const partials: [number, number][] = [
    [0.5, 0.5],
    [1, 1],
    [1.183, 0.6],
    [1.506, 0.45],
    [2, 0.35],
    [2.514, 0.25],
    [2.662, 0.2],
    [3.011, 0.15],
    [4.166, 0.1],
    [5.433, 0.06],
  ];
  const decay = opts.decay ?? 3.5;
  const o = out(ac, 0.6, opts.pan ?? 0);
  for (const [ratio, amp] of partials) {
    const osc = ac.createOscillator();
    osc.type = 'sine';
    osc.frequency.value = freq * ratio;
    const g = ac.createGain();
    const v = (opts.vol ?? 0.25) * amp;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(v, t + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, t + decay / Math.sqrt(ratio));
    osc.connect(g).connect(o);
    osc.start(t);
    osc.stop(t + decay + 0.1);
  }
}

/** Brass horn note (detuned saws, swelling lowpass, gentle vibrato). */
export function horn(ac: AudioContext, freq: number, t: number, dur: number, vol = 0.18) {
  const o = out(ac, 0.45);
  const f = ac.createBiquadFilter();
  f.type = 'lowpass';
  f.Q.value = 2;
  f.frequency.setValueAtTime(freq * 1.2, t);
  f.frequency.linearRampToValueAtTime(freq * 5, t + 0.08);
  f.frequency.linearRampToValueAtTime(freq * 3, t + dur);
  const g = ac.createGain();
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(vol, t + 0.05);
  g.gain.setValueAtTime(vol * 0.85, t + dur - 0.05);
  g.gain.linearRampToValueAtTime(0, t + dur + 0.12);
  f.connect(g).connect(o);
  const lfo = ac.createOscillator();
  lfo.frequency.value = 5.5;
  const lfoGain = ac.createGain();
  lfoGain.gain.value = freq * 0.006;
  lfo.connect(lfoGain);
  for (const det of [-6, 0, 7]) {
    const osc = ac.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.value = freq;
    osc.detune.value = det;
    lfoGain.connect(osc.frequency);
    osc.connect(f);
    osc.start(t);
    osc.stop(t + dur + 0.2);
  }
  lfo.start(t);
  lfo.stop(t + dur + 0.2);
}

/** War drum / timpani hit. */
export function drum(
  ac: AudioContext,
  t: number,
  opts: { vol?: number; pitch?: number; send?: number } = {},
) {
  const v = opts.vol ?? 0.6;
  const p = opts.pitch ?? 110;
  const o = out(ac, opts.send ?? 0.3);
  const osc = ac.createOscillator();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(p, t);
  osc.frequency.exponentialRampToValueAtTime(p * 0.42, t + 0.35);
  const g = ac.createGain();
  g.gain.setValueAtTime(v, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + 0.7);
  osc.connect(g).connect(o);
  osc.start(t);
  osc.stop(t + 0.8);
  noise(ac, t, 0.08, { type: 'lowpass', freq: 900, vol: v * 0.5, send: 0.2 });
}

/** Filtered noise burst (swords, pages, wind, water). */
export function noise(
  ac: AudioContext,
  t: number,
  dur: number,
  opts: {
    type?: BiquadFilterType;
    freq?: number;
    to?: number;
    q?: number;
    vol?: number;
    send?: number;
    pan?: number;
    attack?: number;
  } = {},
) {
  const src = ac.createBufferSource();
  src.buffer = noiseBuf;
  const f = ac.createBiquadFilter();
  f.type = opts.type ?? 'bandpass';
  f.Q.value = opts.q ?? 1;
  f.frequency.setValueAtTime(opts.freq ?? 2000, t);
  if (opts.to) f.frequency.exponentialRampToValueAtTime(opts.to, t + dur);
  const g = ac.createGain();
  const v = opts.vol ?? 0.3;
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(v, t + (opts.attack ?? 0.005));
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  src
    .connect(f)
    .connect(g)
    .connect(out(ac, opts.send ?? 0.4, opts.pan ?? 0));
  src.start(t, Math.random());
  src.stop(t + dur + 0.05);
}

/** Pure sine ping (sparkles, water drops). */
export function ping(
  ac: AudioContext,
  freq: number,
  t: number,
  opts: { vol?: number; dur?: number; to?: number; pan?: number; type?: OscillatorType } = {},
) {
  const osc = ac.createOscillator();
  osc.type = opts.type ?? 'sine';
  osc.frequency.setValueAtTime(freq, t);
  if (opts.to) osc.frequency.exponentialRampToValueAtTime(opts.to, t + (opts.dur ?? 0.3));
  const g = ac.createGain();
  g.gain.setValueAtTime(opts.vol ?? 0.08, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + (opts.dur ?? 0.3));
  osc.connect(g).connect(out(ac, 0.8, opts.pan ?? 0));
  osc.start(t);
  osc.stop(t + (opts.dur ?? 0.3) + 0.05);
}

/** Choir "aah" pad (saws through vowel formants). */
export function choir(ac: AudioContext, notes: number[], t: number, dur: number, vol = 0.05) {
  const o = out(ac, 0.8);
  const g = ac.createGain();
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(vol, t + dur * 0.35);
  g.gain.linearRampToValueAtTime(0, t + dur);
  g.connect(o);
  for (const [fq, q, amp] of [
    [800, 8, 1],
    [1150, 10, 0.6],
    [2900, 12, 0.25],
  ] as const) {
    const f = ac.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = fq;
    f.Q.value = q;
    const fg = ac.createGain();
    fg.gain.value = amp;
    f.connect(fg).connect(g);
    for (const m of notes) {
      for (const det of [-8, 8]) {
        const osc = ac.createOscillator();
        osc.type = 'sawtooth';
        osc.frequency.value = hz(m);
        osc.detune.value = det;
        osc.connect(f);
        osc.start(t);
        osc.stop(t + dur + 0.1);
      }
    }
  }
}

/** Low, ominous detuned drone with a slow filter sweep. */
export function drone(ac: AudioContext, notes: number[], t: number, dur: number, vol = 0.09) {
  const o = out(ac, 0.6);
  const f = ac.createBiquadFilter();
  f.type = 'lowpass';
  f.frequency.setValueAtTime(180, t);
  f.frequency.linearRampToValueAtTime(700, t + dur * 0.6);
  f.frequency.linearRampToValueAtTime(200, t + dur);
  const g = ac.createGain();
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(vol, t + dur * 0.3);
  g.gain.linearRampToValueAtTime(0, t + dur);
  f.connect(g).connect(o);
  for (const m of notes) {
    for (const det of [-12, 0, 13]) {
      const osc = ac.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.value = hz(m);
      osc.detune.value = det;
      osc.connect(f);
      osc.start(t);
      osc.stop(t + dur + 0.1);
    }
  }
}

/** Soft felt piano note (sine + triangle partials, quick attack, long gentle decay, muted highs). */
export function piano(ac: AudioContext, freq: number, t: number, opts: { vol?: number; dur?: number; pan?: number; send?: number } = {}) {
  const dur = opts.dur ?? 3.5;
  const o = out(ac, opts.send ?? 0.75, opts.pan ?? 0);
  const lp = ac.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.setValueAtTime(Math.min(5000, freq * 6), t);
  lp.frequency.exponentialRampToValueAtTime(Math.max(400, freq * 1.5), t + dur);
  const g = ac.createGain();
  const v = opts.vol ?? 0.12;
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(v, t + 0.008);
  g.gain.exponentialRampToValueAtTime(v * 0.35, t + 0.4);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  lp.connect(g).connect(o);
  for (const [ratio, type, amp] of [[1, 'triangle', 1], [2, 'sine', 0.35], [3, 'sine', 0.12], [1.002, 'sine', 0.5]] as const) {
    const osc = ac.createOscillator();
    osc.type = type;
    osc.frequency.value = freq * ratio;
    const og = ac.createGain();
    og.gain.value = amp;
    osc.connect(og).connect(lp);
    osc.start(t);
    osc.stop(t + dur + 0.05);
  }
}

/* ───────────── the sound catalogue ───────────── */

// D dorian, a medieval-sounding mode.
const DORIAN = [62, 64, 65, 67, 69, 71, 72];
const PENTA = [74, 76, 79, 81, 83, 86, 88, 91];

type Play = (ac: AudioContext, t: number) => void;

export interface SoundDef {
  id: string;
  name: string;
  group: 'Interface' | 'Magic' | 'Castle' | 'Battle' | 'Darkness' | 'Moments';
  play: Play;
}

export const SOUNDS: SoundDef[] = [
  // Interface
  {
    id: 'tap',
    name: 'Wooden tap',
    group: 'Interface',
    play: (ac, t) => noise(ac, t, 0.05, { freq: 1800, q: 6, vol: 0.25, send: 0.1 }),
  },
  {
    id: 'select',
    name: 'Lute pluck (high)',
    group: 'Interface',
    play: (ac, t) => pluck(ac, hz(74), t, { vol: 0.3, decay: 0.993 }),
  },
  {
    id: 'back',
    name: 'Lute pluck (low)',
    group: 'Interface',
    play: (ac, t) => pluck(ac, hz(62), t, { vol: 0.3, decay: 0.993 }),
  },
  {
    id: 'page',
    name: 'Parchment turn',
    group: 'Interface',
    play: (ac, t) => {
      noise(ac, t, 0.12, { freq: 3500, to: 1200, q: 0.7, vol: 0.18, attack: 0.03 });
      noise(ac, t + 0.1, 0.1, { freq: 2500, to: 900, q: 0.7, vol: 0.12, attack: 0.02 });
    },
  },
  {
    id: 'error',
    name: 'Dull thud',
    group: 'Interface',
    play: (ac, t) => {
      drum(ac, t, { vol: 0.35, pitch: 70, send: 0.1 });
      pluck(ac, hz(50), t, { vol: 0.2, bright: 0.2 });
      pluck(ac, hz(56), t + 0.02, { vol: 0.15, bright: 0.2 });
    },
  },
  {
    id: 'coin',
    name: 'Gold coin',
    group: 'Interface',
    play: (ac, t) => {
      ping(ac, 2637, t, { vol: 0.06, dur: 0.25 });
      ping(ac, 3520, t + 0.06, { vol: 0.05, dur: 0.4 });
    },
  },

  // Magic
  {
    id: 'sparkle',
    name: 'Fairy sparkle',
    group: 'Magic',
    play: (ac, t) => {
      for (let i = 0; i < 10; i++)
        ping(ac, hz(PENTA[(i * 3) % PENTA.length]! + 12), t + i * 0.045, {
          vol: 0.04,
          dur: 0.5,
          pan: Math.sin(i) * 0.7,
        });
    },
  },
  {
    id: 'reveal',
    name: 'Harp glissando (reveal)',
    group: 'Magic',
    play: (ac, t) => {
      DORIAN.concat(DORIAN.map((m) => m + 12)).forEach((m, i) =>
        pluck(ac, hz(m), t + i * 0.04, {
          vol: 0.22,
          decay: 0.997,
          bright: 0.7,
          pan: -0.6 + i * 0.09,
        }),
      );
    },
  },
  {
    id: 'hide',
    name: 'Harp descend (hide)',
    group: 'Magic',
    play: (ac, t) => {
      [...DORIAN]
        .reverse()
        .forEach((m, i) =>
          pluck(ac, hz(m + 12), t + i * 0.035, { vol: 0.15, decay: 0.995, bright: 0.7 }),
        );
    },
  },
  {
    id: 'spell',
    name: 'Spell cast',
    group: 'Magic',
    play: (ac, t) => {
      noise(ac, t, 0.7, { freq: 300, to: 6000, q: 3, vol: 0.22, attack: 0.5, send: 0.7 });
      choir(ac, [62, 69, 74], t + 0.4, 1.6, 0.04);
      for (let i = 0; i < 6; i++)
        ping(ac, hz(PENTA[i]! + 12), t + 0.6 + i * 0.05, { vol: 0.03, dur: 0.6 });
    },
  },
  {
    id: 'lady',
    name: 'Lady of the Lake (water)',
    group: 'Magic',
    play: (ac, t) => {
      for (let i = 0; i < 8; i++)
        ping(ac, 600 + i * 90, t + i * 0.12 + Math.random() * 0.05, {
          vol: 0.05,
          dur: 0.18,
          to: 1400 + i * 120,
          pan: Math.cos(i) * 0.6,
        });
      bell(ac, hz(86), t + 0.9, { vol: 0.12, decay: 3 });
    },
  },
  {
    id: 'portal',
    name: 'Mystic choir',
    group: 'Magic',
    play: (ac, t) => choir(ac, [57, 62, 65, 69], t, 2.4, 0.06),
  },

  // Castle
  {
    id: 'bell',
    name: 'Castle bell toll',
    group: 'Castle',
    play: (ac, t) => bell(ac, hz(50), t, { vol: 0.35, decay: 6 }),
  },
  {
    id: 'chimes',
    name: 'Tower chimes',
    group: 'Castle',
    play: (ac, t) => {
      [74, 72, 69, 62].forEach((m, i) =>
        bell(ac, hz(m + 12), t + i * 0.35, { vol: 0.12, decay: 2.5, pan: -0.4 + i * 0.25 }),
      );
    },
  },
  {
    id: 'strum',
    name: 'Lute strum',
    group: 'Castle',
    play: (ac, t) => {
      [50, 57, 62, 65, 69].forEach((m, i) =>
        pluck(ac, hz(m), t + i * 0.025, { vol: 0.25, decay: 0.997 }),
      );
    },
  },
  {
    id: 'fanfare',
    name: 'Royal fanfare',
    group: 'Castle',
    play: (ac, t) => {
      const n = [
        [62, 0.18],
        [62, 0.12],
        [62, 0.12],
        [69, 0.5],
        [67, 0.18],
        [69, 0.18],
        [74, 0.9],
      ] as const;
      let at = t;
      for (const [m, d] of n) {
        horn(ac, hz(m), at, d);
        horn(ac, hz(m - 12), at, d, 0.08);
        at += d + 0.03;
      }
    },
  },
  {
    id: 'horn-call',
    name: 'Hunting horn call',
    group: 'Castle',
    play: (ac, t) => {
      horn(ac, hz(57), t, 0.35);
      horn(ac, hz(62), t + 0.4, 0.8);
    },
  },

  // Battle
  {
    id: 'drum',
    name: 'War drum',
    group: 'Battle',
    play: (ac, t) => {
      drum(ac, t);
      drum(ac, t + 0.45, { vol: 0.45 });
      drum(ac, t + 0.7, { vol: 0.7, pitch: 95 });
    },
  },
  {
    id: 'drumroll',
    name: 'Timpani roll',
    group: 'Battle',
    play: (ac, t) => {
      for (let i = 0; i < 22; i++)
        drum(ac, t + i * 0.07, { vol: 0.08 + i * 0.022, pitch: 100, send: 0.2 });
      drum(ac, t + 1.6, { vol: 0.8, pitch: 120 });
    },
  },
  {
    id: 'sword',
    name: 'Sword drawn',
    group: 'Battle',
    play: (ac, t) => {
      noise(ac, t, 0.55, { freq: 2500, to: 7000, q: 8, vol: 0.18, attack: 0.08 });
      ping(ac, 3200, t + 0.45, { vol: 0.04, dur: 0.6 });
    },
  },
  {
    id: 'clash',
    name: 'Sword clash',
    group: 'Battle',
    play: (ac, t) => {
      noise(ac, t, 0.35, { freq: 4200, q: 14, vol: 0.4, send: 0.5 });
      [2300, 3100, 4700].forEach((f) => ping(ac, f, t, { vol: 0.05, dur: 0.6, type: 'triangle' }));
    },
  },

  // Darkness
  { id: 'dark', name: 'Evil drone', group: 'Darkness', play: (ac, t) => drone(ac, [38, 44], t, 3) },
  {
    id: 'doom',
    name: 'Doom toll',
    group: 'Darkness',
    play: (ac, t) => {
      bell(ac, hz(38), t, { vol: 0.35, decay: 6 });
      drone(ac, [26, 32], t, 3.5, 0.12);
    },
  },
  {
    id: 'heartbeat',
    name: 'Heartbeat (tension)',
    group: 'Darkness',
    play: (ac, t) => {
      for (let i = 0; i < 4; i++) {
        drum(ac, t + i * 0.8, { vol: 0.5, pitch: 60, send: 0.1 });
        drum(ac, t + i * 0.8 + 0.22, { vol: 0.35, pitch: 55, send: 0.1 });
      }
    },
  },
  {
    id: 'whisper',
    name: 'Night wind',
    group: 'Darkness',
    play: (ac, t) =>
      noise(ac, t, 3, {
        type: 'bandpass',
        freq: 500,
        to: 900,
        q: 4,
        vol: 0.12,
        attack: 1.2,
        send: 0.8,
      }),
  },

  // Moments (combinations used during the game)
  {
    id: 'approved',
    name: 'Team approved',
    group: 'Moments',
    play: (ac, t) => {
      horn(ac, hz(62), t, 0.2);
      horn(ac, hz(69), t + 0.22, 0.6);
      pluck(ac, hz(74), t + 0.22, { vol: 0.2 });
    },
  },
  {
    id: 'rejected',
    name: 'Team rejected',
    group: 'Moments',
    play: (ac, t) => {
      drum(ac, t, { vol: 0.5, pitch: 80 });
      horn(ac, hz(57), t, 0.3, 0.12);
      horn(ac, hz(56), t + 0.32, 0.6, 0.12);
    },
  },
  {
    id: 'success',
    name: 'Quest succeeded',
    group: 'Moments',
    play: (ac, t) => {
      SOUNDS_BY_ID.fanfare!.play(ac, t);
      SOUNDS_BY_ID.chimes!.play(ac, t + 1.2);
    },
  },
  {
    id: 'fail',
    name: 'Quest failed',
    group: 'Moments',
    play: (ac, t) => {
      SOUNDS_BY_ID.clash!.play(ac, t);
      SOUNDS_BY_ID.doom!.play(ac, t + 0.2);
    },
  },
  {
    id: 'good-win',
    name: 'Good triumphs',
    group: 'Moments',
    play: (ac, t) => {
      SOUNDS_BY_ID.fanfare!.play(ac, t);
      [50, 57, 62].forEach((m, i) =>
        bell(ac, hz(m + 12), t + 1.8 + i * 0.5, { vol: 0.2, decay: 4 }),
      );
      choir(ac, [62, 66, 69], t + 1.8, 3, 0.05);
    },
  },
  {
    id: 'evil-win',
    name: 'Evil triumphs',
    group: 'Moments',
    play: (ac, t) => {
      SOUNDS_BY_ID.doom!.play(ac, t);
      choir(ac, [50, 53, 56], t + 0.5, 3.5, 0.05);
      drum(ac, t + 2, { vol: 0.8, pitch: 70 });
    },
  },
  {
    id: 'night',
    name: 'Night falls',
    group: 'Moments',
    play: (ac, t) => {
      bell(ac, hz(50), t, { vol: 0.3, decay: 6 });
      SOUNDS_BY_ID.whisper!.play(ac, t + 0.5);
    },
  },
  {
    id: 'dawn',
    name: 'Dawn breaks',
    group: 'Moments',
    play: (ac, t) => {
      SOUNDS_BY_ID['horn-call']!.play(ac, t);
      SOUNDS_BY_ID.chimes!.play(ac, t + 1.2);
    },
  },
  {
    id: 'pass',
    name: 'Pass the phone',
    group: 'Moments',
    play: (ac, t) => {
      pluck(ac, hz(69), t, { vol: 0.22 });
      pluck(ac, hz(74), t + 0.12, { vol: 0.22 });
      ping(ac, 2200, t + 0.25, { vol: 0.03, dur: 0.5 });
    },
  },
  {
    id: 'assassin',
    name: 'The Assassin rises',
    group: 'Moments',
    play: (ac, t) => {
      SOUNDS_BY_ID.sword!.play(ac, t);
      SOUNDS_BY_ID.heartbeat!.play(ac, t + 0.6);
      SOUNDS_BY_ID.dark!.play(ac, t + 0.3);
    },
  },
];

const SOUNDS_BY_ID: Record<string, SoundDef> = Object.fromEntries(SOUNDS.map((s) => [s.id, s]));

export function playSound(id: string, delay = 0): void {
  const ac = audioContext();
  const def = SOUNDS_BY_ID[id];
  if (!ac || !def) return;
  def.play(ac, now(ac) + delay);
}

export function setMasterVolume(v: number): void {
  audioContext();
  if (master) master.gain.value = v;
}
