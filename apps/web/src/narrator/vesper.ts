/**
 * Vesper, Keeper of the Last Light: the game's narrator. An original character drawn in code
 * on a 64x64 pixel grid (no image files), with a mood for every voice line.
 */
export const MOODS = [
  'calm',
  'happy',
  'surprised',
  'angry',
  'sinister',
  'sad',
  'whisper',
  'suspicious',
  'mystic',
  'triumph',
] as const;
export type Mood = (typeof MOODS)[number];
export const LOOKS = { moon: 'Moon cowl', antlers: 'Antlered', pilgrim: 'Pilgrim' } as const;
export type Look = keyof typeof LOOKS;

export interface VesperPose {
  /** Mouth openness, 0 (closed) to 3. */
  m: number;
  blink: boolean;
  /** Animation frame, about 8 per second. */
  f: number;
  /** Frames since the current mood began (drives the pop-in). */
  age: number;
  mood: Mood;
  look: Look;
  talking: boolean;
}

type Cue = readonly [Mood, ...(readonly [phrase: string, mood: Mood])[]];

/** Mood per line id. Extra pairs switch mood when the text reaches that phrase. */
export const CUES: Record<string, Cue> = {
  'prologue-1': ['mystic', ['Its banners', 'calm'], ['believed', 'sad']],
  'prologue-2': ['angry', ['Beneath', 'whisper'], ['One knight', 'suspicious']],
  'prologue-3': ['suspicious', ['And you', 'sinister']],
  'prologue-merlin': ['mystic', ['But if', 'whisper'], ['a dagger', 'sinister']],
  'prologue-4': ['calm', ['Three victories', 'happy'], ['Three failures', 'angry']],
  'prologue-5': ['suspicious', ['Perhaps', 'sinister'], ['Let the game', 'triumph']],
  'mc-welcome': ['happy', ['Tell me', 'calm'], ['and we shall', 'happy']],
  'mc-deal': ['mystic', ['The secret phone', 'calm'], ['and tell no one', 'whisper']],
  'mc-pass-phone': ['calm'],
  'mc-night': ['whisper'],
  'close-eyes': ['whisper'],
  'evil-open': ['sinister'],
  'evil-open-oberon': ['sinister'],
  'evil-close': ['whisper'],
  'evil-thumbs': ['whisper'],
  'evil-thumbs-oberon': ['whisper'],
  'evil-thumbs-mordred': ['whisper'],
  'evil-thumbs-oberon-mordred': ['whisper'],
  'merlin-open': ['mystic'],
  'merlin-close': ['whisper'],
  'percival-thumbs': ['whisper'],
  'percival-thumbs-morgana': ['whisper'],
  'percival-open': ['mystic'],
  'percival-open-morgana': ['suspicious'],
  'percival-close': ['whisper'],
  'percival-close-morgana': ['whisper'],
  'all-open': ['happy'],
  'mc-dawn': ['happy'],
  'mc-vote-call': ['calm', ['Show', 'surprised']],
  'mc-last-chance': ['surprised', ['if this', 'angry']],
  'mc-quest-go': ['triumph', ['Pass', 'calm']],
  'quest-success': ['triumph', ['Camelot', 'happy']],
  'quest-fail': ['angry', ['There is', 'suspicious']],
  'mc-lady': ['mystic', ['Pass', 'calm']],
  'assassin-choose': ['triumph', ['but too soon', 'surprised'], ['Evil has', 'sinister']],
  'assassin-strike': ['whisper', ['The blade', 'surprised']],
  'good-wins': ['whisper', ['Merlin lives', 'surprised'], ['The traitors', 'triumph']],
  'good-wins-quests': ['triumph'],
  'evil-wins-merlin': ['surprised', ['The wizard', 'sad'], ['The traitors', 'sinister']],
  'evil-wins-quests': ['sad', ['and darkness', 'sinister']],
  'evil-wins-rejections': ['angry', ['The council', 'sad'], ['evil has', 'sinister']],
  'epilogue-good': ['happy', ['Well fought', 'triumph']],
  'epilogue-evil': ['sinister'],
};

/** Vesper's mood once `pos` characters of the line have been spoken. */
export function moodAt(id: string, text: string, pos: number): Mood {
  const cue = CUES[id];
  if (!cue) return 'calm';
  const [first, ...rest] = cue;
  let mood: Mood = first;
  for (const [phrase, next] of rest) if (pos > text.indexOf(phrase)) mood = next;
  return mood;
}

const W = 64;
const INK = '#0b0716';
const B = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
type Ramp = readonly [string, string, string];
type Pt = readonly [number, number];
const CLOAK: Ramp = ['#2c1a52', '#4f2f8f', '#7d55c7'];
const GOLD = '#e8b84a';
const EYE: Record<Mood, string> = {
  calm: '#d9c2ff',
  happy: '#ffe9a8',
  surprised: '#ffffff',
  angry: '#ff6b7d',
  sinister: '#ff5fc8',
  sad: '#8fb8ff',
  whisper: '#b79af0',
  suspicious: '#d8f07a',
  mystic: '#7df0e0',
  triumph: '#ffd75e',
};
const GLYPH = {
  '!': ['###', '###', '###', '###', '.#.', '...', '###', '###'],
  '?': ['.###.', '##.##', '...##', '..##.', '..##.', '.....', '..##.', '..##.'],
  '…': ['##.##.##', '##.##.##'],
  vein: ['.#..#.', '##..##', '......', '......', '##..##', '.#..#.'],
  note: ['..####', '..#..#', '..#..#', '###.##', '###.##'],
  drop: ['.#.', '.#.', '###', '###', '.#.'],
  spark: ['..#..', '..#..', '#####', '..#..', '..#..'],
  skull: ['.#####.', '#######', '#..#..#', '#######', '.#####.', '.#.#.#.'],
};
/** Draws one frame of Vesper onto a 64x64 canvas. */
export function drawVesper(
  ctx: Pick<CanvasRenderingContext2D, 'clearRect' | 'fillRect' | 'fillStyle'>,
  pose: VesperPose,
): void {
  const { m, blink, f, age, mood, look, talking } = pose;
  const a = new Array<string | null>(W * W).fill(null);
  const set = (x: number, y: number, c: string) => {
    x = Math.round(x);
    y = Math.round(y);
    if (x >= 0 && y >= 0 && x < W && y < W) a[y * W + x] = c;
  };
  const rect = (x: number, y: number, w: number, h: number, c: string) => {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) set(x + i, y + j, c);
  };
  const ball = (cx: number, cy: number, rx: number, ry: number, col: string | Ramp) => {
    const r: Ramp = typeof col === 'string' ? [col, col, col] : col;
    for (let y = Math.floor(cy - ry); y <= cy + ry; y++)
      for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
        const u = (x - cx) / rx,
          v = (y - cy) / ry;
        if (u * u + v * v > 1) continue;
        const l = 0.5 + u * 0.4 - v * 0.5 + ((B[(y & 3) * 4 + (x & 3)] ?? 0) / 16 - 0.5) * 0.25;
        set(x, y, r[l > 0.82 ? 2 : l > 0.32 ? 1 : 0]);
      }
  };
  const poly = (p: readonly Pt[], c: string) => {
    for (let y = 0; y < W; y++)
      for (let x = 0; x < W; x++) {
        let q = false;
        for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
          const [xi, yi] = p[i]!;
          const [xj, yj] = p[j]!;
          if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) q = !q;
        }
        if (q) set(x, y, c);
      }
  };
  const glyph = (g: keyof typeof GLYPH, x: number, y: number, c: string) => {
    const s = GLYPH[g];
    s.forEach((r, j) =>
      [...r].forEach((ch, i) => {
        if (ch === '#')
          for (const [u, v] of [
            [1, 0],
            [-1, 0],
            [0, 1],
            [0, -1],
          ] as const)
            set(x + i + u, y + j + v, INK);
      }),
    );
    s.forEach((r, j) => [...r].forEach((ch, i) => ch === '#' && set(x + i, y + j, c)));
  };
  const e = EYE[mood],
    wave = [0, 1, 1, 0, -1, -1][f % 6]!;
  let dx = 0,
    dy = f % 8 < 4 ? 0 : 1;
  if (mood === 'surprised') {
    dy = age < 2 ? -5 : age < 4 ? -2 : 0;
    dx = age < 6 ? (age % 2 ? 1 : -1) : 0;
  }
  if (mood === 'angry') {
    dx = talking && m > 1 ? (f % 2 ? 1 : -1) : 0;
    dy = m > 1 ? 1 : 0;
  }
  if (mood === 'happy' || mood === 'triumph') dy = [0, -1, -2, -1][f % 4]!;
  if (mood === 'sad') dy = 3;
  if (mood === 'whisper') dy = 2;
  if (mood === 'sinister') dx = [0, 0, 1, 1, 0, 0, -1, -1][f % 8]!;
  const X = 27 + dx,
    Y = 30 + dy,
    lift =
      mood === 'triumph'
        ? -5
        : mood === 'surprised'
          ? -3
          : mood === 'sad'
            ? 4
            : mood === 'whisper'
              ? 3
              : 0;
  // cloak and mantle
  poly(
    [
      [2, 64],
      [6, 53],
      [14, 46],
      [40, 46],
      [49, 53],
      [52, 64],
    ],
    CLOAK[0],
  );
  poly(
    [
      [9, 64],
      [15, 48],
      [22, 64],
    ],
    CLOAK[1],
  );
  poly(
    [
      [33, 64],
      [40, 48],
      [45, 64],
    ],
    CLOAK[1],
  );
  rect(27, 50, 1, 14, INK);
  // raised sleeve, hand and birdcage lantern with a living moth of light
  const lx = 54,
    ly = 22 + lift,
    sw = wave * (mood === 'surprised' || mood === 'angry' ? 1.6 : 0.7);
  poly(
    [
      [37, 58],
      [44, 40 + lift / 2],
      [50, ly + 5],
      [57, ly + 7],
      [56, 46 + lift / 2],
      [48, 63],
    ],
    CLOAK[1],
  );
  poly(
    [
      [48, 63],
      [56, 46 + lift / 2],
      [57, ly + 7],
      [54, ly + 7],
      [50, 50],
    ],
    CLOAK[2],
  );
  rect(50, ly + 5, 8, 2, GOLD);
  ball(lx, ly + 2, 3.2, 3, ['#1a0f33', '#3a2766', '#5d459a']);
  const cx = lx + sw,
    cy = ly + 18;
  rect(lx - 1, ly + 5, 2, 3, GOLD);
  ball(cx, cy, 7.5, 9, '#1c1038');
  ball(cx, cy, 4 + m * 0.6, 5 + m * 0.6, e);
  ball(cx, cy, 2.5, 3, '#fff');
  const flap = f % 2 ? 2.4 : 1.4;
  for (const s of [-1, 1]) {
    ball(cx + s * flap, cy - 2, flap, 2.4, '#fff');
    ball(cx + s * flap * 0.8, cy + 2, flap * 0.8, 1.6, '#fff');
  }
  rect(cx, cy - 3, 1, 7, '#5d459a');
  for (const w of [-7, -4, 4, 7])
    for (let y = -7; y < 8; y++) set(cx + w * Math.sqrt(1 - (y / 9.5) ** 2), cy + y, GOLD);
  rect(cx - 6, cy + 8, 13, 2, GOLD);
  rect(cx - 3, cy + 10, 7, 1, '#9a6d1e');
  rect(cx - 5, cy - 8, 11, 1, GOLD);
  rect(cx - 2, cy - 10, 5, 2, GOLD);
  // hood
  if (look === 'antlers')
    for (const s of [-1, 1]) {
      const q = (u: number, v: number): Pt => [X + s * u, Y + v];
      const A = '#d5cbe6';
      poly([q(8, -17), q(15, -24), q(14, -30), q(16, -29), q(17, -22), q(12, -14)], A);
      poly([q(15, -23), q(19, -26), q(20, -24), q(16, -20)], A);
      poly([q(12, -20), q(10, -27), q(12, -27), q(14, -21)], A);
      rect(X + s * 18, Y - 21, 1, 3, GOLD);
      rect(X + s * 18 - 1, Y - 18 + (f % 4 > 1 ? 1 : 0), 3, 3, e);
    }
  ball(X, Y, 20, 20, CLOAK);
  if (look !== 'pilgrim')
    poly(
      [
        [X - 14, Y - 13],
        [X - 3, Y - 27],
        [X + 3, Y - 26],
        [X + 15, Y - 12],
      ],
      CLOAK[1],
    );
  poly(
    [
      [X - 20, Y],
      [X - 17, Y + 16],
      [X - 6, Y + 22],
      [X + 6, Y + 22],
      [X + 17, Y + 16],
      [X + 20, Y],
    ],
    CLOAK[0],
  );
  ball(X, Y + 3, 16, 17, GOLD);
  ball(X, Y + 3, 15, 16, '#1d0f3a');
  ball(X, Y + 4, 13.5, 14, '#110823');
  for (let i = 0; i < 9; i++) set(X - 17 + i * 0.4, Y - 8 + i * 3, CLOAK[2]);
  if (look === 'moon') {
    ball(X, Y - 17, 5, 5, '#f4eaff');
    ball(X, Y - 19.5, 4.2, 4.2, CLOAK[1]);
    rect(X, Y - 20, 1, 2, e);
  }
  if (look === 'antlers') {
    rect(X - 1, Y - 18, 3, 5, e);
    rect(X - 2, Y - 17, 5, 3, e);
  }
  if (look === 'pilgrim') {
    ball(X, Y - 16, 13, 11, ['#1b1236', '#32215f', '#523a8a']);
    ball(X, Y - 11, 26, 4.5, ['#1b1236', '#32215f', '#523a8a']);
    rect(X - 13, Y - 15, 27, 2, GOLD);
    for (const [u, h] of [
      [-19, 5],
      [-15, 3],
      [18, 4],
    ] as const) {
      rect(X + u, Y - 13 - h, 3, h, '#efe4d0');
      rect(X + u + 1, Y - 16 - h - ((f + u) & 1), 1, 3 + ((f + u) & 1), e);
    }
  }
  // eyes
  const ex = 6,
    ey = Y + 2,
    dark = '#110823',
    glow = '#4b2a86';
  for (const s of [-1, 1]) {
    const x = X + s * ex;
    if (blink && mood !== 'happy') {
      rect(x - 3, ey + 1, 6, 1, e);
      continue;
    }
    if (mood === 'happy') {
      for (let i = -3; i <= 3; i++) rect(x + i, ey - 2 + Math.abs(i), 1, 2, e);
      continue;
    }
    if (mood === 'triumph') {
      ball(x, ey, 4.4, 4.4, glow);
      rect(x - 4, ey, 9, 1, e);
      rect(x, ey - 4, 1, 9, e);
      ball(x, ey, 2.4, 2.4, '#fff');
      continue;
    }
    if (mood === 'mystic') {
      ball(x, ey, 4, 4, e);
      ball(x + 1.4, ey - 1.2, 3, 3, dark);
      set(x + 1, ey - 1, '#fff');
      continue;
    }
    if (mood === 'surprised') {
      ball(x, ey - 1, 5, 5.6, glow);
      ball(x, ey - 1, 4.2, 4.8, e);
      ball(x, ey - 1, 1.4, 1.4, dark);
      continue;
    }
    ball(x, ey, 4.4, 5, glow);
    ball(x, ey, 3.4, 4, e);
    rect(x - 1, ey - 1, 2, 2, '#fff');
    if (mood === 'angry' || mood === 'sinister') {
      const k = mood === 'sinister' ? 1 : 0;
      poly(
        [
          [x - s * 6, ey + 2 + k],
          [x + s * 6, ey - 5 + k],
          [x + s * 6, ey - 8],
          [x - s * 6, ey - 8],
        ],
        dark,
      );
    }
    if (mood === 'sad')
      poly(
        [
          [x + s * 6, ey + 2],
          [x - s * 6, ey - 5],
          [x - s * 6, ey - 8],
          [x + s * 6, ey - 8],
        ],
        dark,
      );
    if (mood === 'whisper') rect(x - 5, ey - 6, 11, 6, dark);
    if (mood === 'suspicious' && s === -1) {
      rect(x - 5, ey - 6, 11, 6, dark);
      rect(x - 5, ey + 2, 11, 4, dark);
    }
    if (mood === 'suspicious' && s === 1) rect(x - 4, ey - 8, 8, 1, e);
  }
  // mouth: light spilling out of the hood
  const my = Y + 11;
  if (mood === 'sinister' || mood === 'triumph' || mood === 'happy') {
    const w = mood === 'sinister' ? 8 : 5,
      h = m;
    for (let i = -w; i <= w; i++) {
      const t = Math.round(2.5 * (1 - (i / w) ** 2));
      rect(
        X + i,
        my - 2 + t,
        1,
        1 + Math.round(h * (1 - (i / w) ** 2)),
        mood === 'sinister' && h && i & 1 ? dark : e,
      );
      if (mood === 'sinister') set(X + i, my - 2 + t, e);
    }
  } else if (m)
    ball(
      X,
      my,
      mood === 'surprised' ? 3 : mood === 'whisper' ? 1.5 + m * 0.4 : 2.5 + m * 0.7,
      0.6 + m * (mood === 'whisper' ? 0.5 : 0.9),
      e,
    );
  else if (mood === 'surprised') ball(X, my, 2, 2.4, e);
  else if (mood === 'sad' || mood === 'angry')
    for (let i = -4; i <= 4; i++) set(X + i, my + (Math.abs(i) > 2 ? 1 : 0), e);
  else rect(X - 3, my, 6, 1, e);
  rect(X - 3, 50 + dy / 2, 7, 5, GOLD);
  rect(X - 1, 51 + dy / 2, 3, 3, e);
  // ink outline
  const b = a.slice();
  for (let y = 0; y < W; y++)
    for (let x = 0; x < W; x++)
      if (
        !b[y * W + x] &&
        ((x && b[y * W + x - 1]) ||
          (x < W - 1 && b[y * W + x + 1]) ||
          (y && b[(y - 1) * W + x]) ||
          (y < W - 1 && b[(y + 1) * W + x]))
      )
        a[y * W + x] = INK;
  // emotes, popping in with the mood
  const up = age < 2 ? 3 : age < 4 ? -1 : 0,
    fl = f % 4 > 1 ? 1 : 0;
  if (mood === 'surprised') {
    glyph('!', 2, 3 + up, '#ffd75e');
    if (age < 10) glyph('!', 7, 5 + up, '#ff6b7d');
  }
  if (mood === 'suspicious') glyph('?', 2, 3 + up + fl, e);
  if (mood === 'angry') glyph('vein', 2 + fl, 4 + up, '#ff4d5e');
  if (mood === 'whisper') glyph('…', 1, 6 + up, e);
  if (mood === 'happy') glyph('note', 2, 4 + up + fl, e);
  if (mood === 'sad') {
    glyph('drop', 3, 5 + (f % 8), e);
  }
  if (mood === 'sinister') glyph('skull', 2, 3 + up + fl, e);
  if (mood === 'mystic')
    for (let i = 0; i < 4; i++) {
      const t = f / 5 + i * 1.57;
      set(6 + Math.cos(t) * 4, 8 + Math.sin(t) * 4, i % 2 ? '#fff' : e);
    }
  if (mood === 'triumph') {
    glyph('spark', 2, 3 + fl, e);
    if (fl) glyph('spark', 6, 11, '#ff9de0');
    for (let i = 0; i < 8; i++)
      set((i * 23 + 5) % 64, (i * 17 + f * 2) % 64, ['#ffd75e', '#ff9de0', '#7df0e0'][i % 3]!);
  }
  ctx.clearRect(0, 0, W, W);
  a.forEach((c, i) => {
    if (c) {
      ctx.fillStyle = c;
      ctx.fillRect(i % W, (i / W) | 0, 1, 1);
    }
  });
}
