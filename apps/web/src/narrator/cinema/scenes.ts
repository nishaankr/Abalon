import {
  claw,
  dagger,
  fist,
  flip,
  goblet,
  helm,
  hooded,
  knight,
  KNIGHTS,
  merlin,
  mordred,
  mordredJaw,
  morgana,
  rat,
  raven,
  shield,
  staff,
  wall,
  type KnightId,
} from './cast';
import {
  BLUE,
  clamp01,
  ease,
  fbm,
  FIRE,
  flame,
  glow,
  H,
  hash,
  mist,
  mix,
  noise,
  once,
  Sculpt,
  sparks,
  vignette,
  VIOLET,
  W,
  type Ctx,
  type Ramp,
} from './engine';
export interface Shot {
  c: Ctx;
  /** Seconds since the scene began. Nothing here follows the narrator's words. */
  t: number;
  /** Reduced motion: the camera holds still. */
  calm: boolean;
}
type Scene = (s: Shot) => void;

const CFIRE: Ramp = ['#c8472e', '#df963d', '#eec967', '#fbe08f', '#fff6d2', '#fff6d2'];
const VFIRE: Ramp = ['#26173f', '#412562', '#653a94', '#9557cf', '#c77dff', '#ecc8ff'];
const px = (c: Ctx, x: number, y: number, w: number, h: number, col: string) => {
  c.fillStyle = col;
  c.fillRect(Math.round(x), Math.round(y), w, h);
};
const blinkAt = (t: number, every: number, seed = 0) => (t + seed) % every < 0.16;

type Sky = 'sunset' | 'night';
const SKIES: Record<Sky, readonly (readonly [number, string])[]> = {
  sunset: [
    [0, '#0b0817'],
    [0.3, '#26173f'],
    [0.52, '#653a6a'],
    [0.7, '#b0505a'],
    [0.84, '#df963d'],
    [1, '#fbe08f'],
  ],
  night: [
    [0, '#04010b'],
    [0.5, '#100d20'],
    [0.85, '#26173f'],
    [1, '#412562'],
  ],
};
/** World sky, 320×240, horizon at the bottom. */
const sky = (k: Sky) =>
  once(`sky${k}`, W, 240, (c) => {
    const g = c.createLinearGradient(0, 0, 0, 240);
    SKIES[k].forEach(([p, col]) => g.addColorStop(p, col));
    c.fillStyle = g;
    c.fillRect(0, 0, W, 240);
    for (let i = 0; i < 130; i++) {
      const y = hash(i, 4) ** 1.6 * 150;
      px(c, hash(i, 3) * W, y, 1, 1, hash(i, 5) > 0.7 ? '#f7f2e4' : '#56506a');
    }
  });
const clouds = (key: string, cols: Ramp, cut: number) =>
  once(`clouds${key}`, W * 2, 90, (c) => {
    const s = new Sculpt(W * 2, 90);
    for (let y = 0; y < 90; y++)
      for (let x = 0; x < W * 2; x++) {
        // two copies cross-faded, so the strip can loop
        const at = (yy: number) => {
          const f = (xx: number) =>
            fbm(xx * 0.019 + 5, yy * 0.085 + cut * 90) * 0.8 + noise(xx * 0.09, yy * 0.2) * 0.2;
          return mix(f(x + W * 2), f(x), x / (W * 2)) + Math.sin((yy / 90) * Math.PI) * 0.16 - 0.02;
        };
        const v = at(y);
        if (v < cut) continue;
        const below = at(y + 4);
        // lit from underneath by the low sun
        s.dot(x, y, below < cut ? cols[2]! : below < cut + 0.05 ? cols[1]! : cols[0]!);
      }
    s.into(c);
  });
function drift(c: Ctx, img: HTMLCanvasElement, x: number, y: number) {
  const o = ((Math.round(x) % img.width) + img.width) % img.width;
  c.drawImage(img, -o, Math.round(y));
  c.drawImage(img, img.width - o, Math.round(y));
}
const ridge = (key: string, seed: number, base: number, amp: number, col: string, edge: string) =>
  once(`ridge${key}`, W + 40, 90, (c) => {
    for (let x = 0; x < W + 40; x++) {
      const y = Math.round(base - fbm(x * 0.022 + seed, seed) * amp - noise(x * 0.2, seed) * 4);
      px(c, x, y, 1, 90, col);
      px(c, x, y, 1, 1, edge);
      if (hash(x, seed) > 0.6) px(c, x, y + 1, 1, 1 + Math.floor(hash(x, 7) * 6), edge);
    }
  });
function flag(
  c: Ctx,
  x: number,
  y: number,
  len: number,
  h: number,
  t: number,
  cols: Ramp = ['#a9794e', '#cb9b54', '#eec967', '#fbe08f'],
) {
  for (let i = 0; i < len; i++) {
    const k = i / len;
    const wave = Math.sin(i * 0.38 - t * 6.5 + x);
    const top = Math.round(y + wave * 2.4 * k + k * 2);
    const tall = Math.max(1, Math.round(h * (1 - k * 0.5)));
    const slope = Math.cos(i * 0.38 - t * 6.5 + x);
    px(
      c,
      x + i,
      top,
      1,
      i > len - 4 && i % 2 ? 1 : tall,
      cols[Math.floor(clamp01(0.5 + slope * 0.5) * 3.9)]!,
    );
    px(c, x + i, top + tall - 1, 1, 1, cols[0]!);
  }
}
/** Tall columns at both edges: a frame on a laptop, out of shot on a phone. */
const columns = () =>
  once('columns', W, 300, (c) => {
    const s = new Sculpt(W, 300);
    for (const [x, lit] of [
      [0, 1],
      [W - 30, -1],
    ] as const) {
      s.part(
        [x, 0, x + 30, 0, x + 30, 300, x, 300],
        ['#07040f', '#141325', '#281b31', '#462c3a', '#7e5544'],
        { hard: true, light: [lit, 0], gain: 1.1, rough: 0.14 },
      );
      for (let y = 0; y < 300; y += 22) {
        s.line([x, y, x + 29, y], '#07040f').line([x, y + 1, x + 29, y + 1], '#462c3a');
        for (let i = 0; i < 9; i++) s.dot(x + hash(i, y) * 30, y + 3 + hash(y, i) * 17, '#0b0817');
      }
      // hanging banner with a gold sword
      const b = x + 7;
      s.part([b, 168, b + 16, 168, b + 16, 250, b + 8, 260, b, 250], BLUE, {
        hard: true,
        light: [lit, 0],
        folds: [0.3, 0.8, 0.06],
        bias: -0.12,
      });
      s.line([b, 168, b + 16, 168], '#eec967')
        .line([b + 1, 249, b + 8, 258, b + 15, 249], '#cb9b54')
        .rect(b + 7, 184, 2, 32, '#eec967')
        .rect(b + 3, 207, 10, 2, '#eec967')
        .dot(b + 7, 183, '#fbe08f');
    }
    s.into(c);
  });
const WX = 32;

/** The castle at sunset with the wall in front of it. `y` is the camera. */
function camelot(c: Ctx, t: number, y: number) {
  const w = (v: number, depth = 1) => Math.round(v - y * depth);
  c.drawImage(sky('sunset'), 0, w(-96, 0.62));
  const sy = w(66, 0.72);
  glow(c, 232, sy, 90, '#df963d', 0.5);
  for (let j = -19; j <= 19; j++) {
    const half = Math.round(Math.sqrt(19.5 * 19.5 - j * j));
    if (j > 3 && (j % 5 === 0 || (j > 10 && j % 5 === 1))) continue;
    px(c, 232 - half, sy + j, half * 2, 1, j < -6 ? '#fff6d2' : j < 6 ? '#fbe08f' : '#eec967');
  }
  const warm: Ramp = ['#56383e', '#a04a52', '#eec967'];
  drift(c, clouds('day', warm, 0.66), t * 1.5, w(-58, 0.66));
  drift(c, clouds('day2', warm, 0.71), t * 3 + 200, w(-8, 0.74));
  for (let i = 0; i < 5; i++) {
    const bx = ((t * 6 + i * 13 + hash(i) * 20) % 380) - 30;
    const by = w(20, 0.72) + Math.abs(i - 2) * 4 + Math.sin(t + i) * 2;
    const up = Math.sin(t * 6 + i * 2) > 0 ? -1 : 1;
    px(c, bx, by, 2, 1, '#281b31');
    px(c, bx - 2, by + up, 2, 1, '#281b31');
    px(c, bx + 2, by + up, 2, 1, '#281b31');
  }
  c.drawImage(ridge('far', 4, 62, 44, '#7a3554', '#d0705a'), -20, w(72, 0.84));
  c.drawImage(ridge('near', 9, 60, 36, '#412562', '#a04a52'), -8, w(88, 0.92));
  // the hill goes on past the picture on the left
  for (let x = 0; x < 34; x++)
    px(c, x, w(75 + Math.round(noise(x * 0.3, 2) * 3)), 1, 80, x % 9 ? '#19162d' : '#281b31');
  // flags sit behind the poles that are part of the picture
  flag(c, WX + 77, w(1), 23, 6, t);
  flag(c, WX + 51, w(16), 15, 4, t + 1);
  flag(c, WX + 103, w(20), 18, 5, t + 2);
  c.drawImage(wall(), WX, w(0));
}

/** Living details on the wall: breathing, blinking, fires. */
function wallLife(c: Ctx, t: number, y: number) {
  KNIGHTS.forEach((k, i) => {
    const x = WX + k.at[0];
    const ky = k.at[1] - y;
    const up = Math.sin(t * 1.7 + i * 1.3) > 0.2 ? 1 : 0;
    c.drawImage(knight(i as KnightId), 0, 0, k.w, 40, x, ky - up, k.w, 40);
    if (blinkAt(t, 3.4 + i, i * 1.1))
      for (const [ex, ey] of k.eyes) px(c, x + ex, ky + ey - up, 2, 1, '#a9794e');
  });
  for (const [fx, seed] of [
    [16, 0],
    [241, 4],
  ] as const) {
    glow(c, WX + fx, 112 - y, 42 + noise(t * 9, seed) * 8, '#df963d', 0.5);
    flame(c, WX + fx, 122 - y, 8, 19, t + seed);
  }
  for (const [cx, cy] of [
    [37, 96],
    [41, 99],
    [219, 95],
    [219, 129],
  ] as const)
    glow(c, WX + cx, cy - y, 11 + noise(t * 8, cx) * 4, '#df963d', 0.55);
  sparks(c, t, 12, [WX - 4, 40 - y, 60, 82], FIRE.slice(1), 12);
  sparks(c, t + 5, 12, [WX + 215, 40 - y, 60, 82], FIRE.slice(1), 12);
}

const longAgo: Scene = ({ c, t, calm }) => {
  // one slow look down from the evening sky to the men on the wall
  const y = calm ? 14 : Math.round(mix(-46, 14, ease(t, 0, 13)));
  camelot(c, t, y);
  wallLife(c, t, y);
  c.drawImage(raven(false), WX + 193, 121 - y);
  c.drawImage(columns(), 0, Math.round(-96 - y * 1.12));
  vignette(c, 0.6);
};
const cavern = () =>
  once('cavern', W, H, (c) => {
    const s = new Sculpt(W, H);
    const P: Ramp = [
      '#04010b',
      '#07040f',
      '#100d20',
      '#19162d',
      '#26173f',
      '#32223c',
      '#3b2b45',
      '#4e3749',
    ];
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) {
        const torch = Math.max(0, 1 - Math.hypot(x - 158, (y - 52) * 1.2) / 120);
        const crag = Math.abs(fbm(x * 0.045, y * 0.02) - 0.5) * 2;
        s.dot(
          x,
          y,
          P[
            Math.floor(
              clamp01(torch * 0.85 + (fbm(x * 0.08, y * 0.06) - 0.5) * 0.7 - crag * 0.35 + 0.1) *
                7.9,
            )
          ]!,
        );
      }
    for (let i = 0; i < 26; i++) {
      const x = i * 13 + hash(i) * 8;
      const l = 10 + hash(i, 2) * 38 * (0.35 + Math.abs(x - 160) / 190);
      const w = 4 + hash(i, 3) * 5;
      s.part(
        [x - w, -2, x + w, -2, x + 1, l, x - 1, l],
        ['#04010b', '#100d20', '#26173f', '#3b2b45', '#56383e'],
        { hard: true, light: [x < 160 ? 1 : -1, 0.1], folds: [0.12, 0, 0.7] },
      );
    }
    for (const [x, d] of [
      [0, 1],
      [300, -1],
    ] as const)
      for (let i = 0; i < 5; i++)
        s.part(
          [x + i * 9 * d, H, x + i * 9 * d + 5, 92 + i * 9, x + i * 9 * d + 12, H],
          ['#04010b', '#100d20', '#26173f', '#3b2b45'],
          { hard: true, light: [d, -0.3] },
        );
    // an iron torch on the far wall
    s.rect(157, 58, 4, 22, '#4e3749')
      .rect(155, 56, 8, 3, '#847f92')
      .rect(158, 60, 1, 18, '#a9794e');
    s.into(c);
  });
function wisp(
  c: Ctx,
  t: number,
  from: readonly [number, number],
  to: readonly [number, number],
  amount: number,
) {
  for (let i = 0; i < 54; i++) {
    const k = (i / 54 + t * 0.2) % 1;
    if (k > amount) continue;
    const a = k * 9 + t * 2 + (i % 3) * 2.1;
    const wide = Math.sin(k * Math.PI) * 9;
    const x = mix(from[0], to[0], k) + Math.cos(a) * wide * 0.5;
    const y = mix(from[1], to[1], k) + Math.sin(a) * wide - Math.sin(k * Math.PI) * 7;
    const r = 2 + Math.sin(k * Math.PI) * 5;
    glow(c, x, y, r * 2.1, i % 3 ? '#412562' : '#653a94', 0.3);
    if (i % 4 === 0) px(c, x, y, 1, 1, '#ecc8ff');
  }
}

const whispers: Scene = ({ c, t }) => {
  c.drawImage(cavern(), 0, 0);
  flame(c, 159, 56, 6, 20, t, VFIRE);
  glow(c, 159, 46, 62 + noise(t * 6, 2) * 12, '#653a94', 0.6);
  mist(c, t, 84, 52, '#412562', 0.55);
  for (let i = 0; i < 2; i++) {
    const k = (t * 0.35 + i * 0.5) % 1;
    px(c, [128, 176][i]!, 24 + k * k * 110, 1, 3, '#8cc4ea');
  }
  const hx = 176;
  const hy = 18 + (Math.sin(t * 1.5) > 0.3 ? 1 : 0);
  c.drawImage(helm(), hx, hy);
  for (const ex of [40, 53]) {
    glow(c, hx + ex, hy + 49, 13, '#4f86c4', 0.55 + noise(t * 2, 4) * 0.25);
    px(c, hx + ex - 3, hy + 48, 6, 2, '#8cc4ea');
    px(c, hx + ex - 1, hy + 48, 2, 2, '#dff4fb');
  }
  const mx = 41;
  const my = 1 + (Math.sin(t * 1.1) > 0 ? 1 : 0);
  const talk = Math.round(Math.abs(Math.sin(t * 3.1) * Math.sin(t * 1.3)) * 2);
  c.drawImage(mordred(), mx, my);
  px(c, mx + 82, my + 75, 11, 3, '#14060f');
  c.drawImage(mordredJaw(), mx + 62, my + 74 + talk);
  if (!blinkAt(t, 4.7)) {
    glow(c, mx + 87, my + 52, 13, '#e2503f', 0.55);
    px(c, mx + 84, my + 51, 7, 2, '#ff3b30');
    px(c, mx + 87, my + 51, 2, 2, '#ffd0b0');
  }
  wisp(c, t * 0.6, [mx + 95, my + 76], [hx + 36, hy + 52], 1);
  c.drawImage(claw(1), 145, 94);
  c.drawImage(rat(false), hx + 96, hy + 78);
  sparks(c, t, 10, [60, 0, 200, 136], VIOLET.slice(2), 5);
  vignette(c, 0.7);
};

/* ═════════════ 3 · Masks ═════════════ */

const SEATS: readonly { id: KnightId; x: number; y: number; flip: boolean; traitor: boolean }[] = [
  { id: 2, x: 12, y: 50, flip: false, traitor: false },
  { id: 0, x: 74, y: 46, flip: true, traitor: true },
  { id: 1, x: 136, y: 41, flip: false, traitor: false },
  { id: 2, x: 205, y: 46, flip: true, traitor: true },
  { id: 0, x: 262, y: 50, flip: false, traitor: false },
];
const seatArt = (i: number, look: 'true' | 'shadow' = 'true') => {
  const seat = SEATS[i]!;
  const k = knight(seat.id, look);
  return seat.flip ? flip(`${seat.id}${look}`, k) : k;
};
const seatEyes = (i: number) => {
  const seat = SEATS[i]!;
  const k = KNIGHTS[seat.id]!;
  return k.eyes.map(([x, y]) => [seat.flip ? k.w - x - 2 : x, y] as const);
};
const hall = () =>
  once('hall', W, H, (c) => {
    const s = new Sculpt(W, H);
    const P: Ramp = ['#100d20', '#19162d', '#281b31', '#32223c', '#462c3a', '#5c3937', '#7e5544'];
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) {
        const row = Math.floor(y / 9);
        const bx = (x + (row % 2) * 11) % 22;
        const joint = bx === 0 || y % 9 === 0;
        const light = Math.max(0, 1 - Math.hypot((x - 160) * 0.62, y - 78) / 112);
        const v =
          light * 0.8 +
          (hash(Math.floor((x + (row % 2) * 11) / 22), row) - 0.5) * 0.16 +
          (noise(x * 0.3, y * 0.3) - 0.5) * 0.16 -
          (joint ? 0.2 : 0) +
          (y % 9 === 1 ? 0.06 : 0);
        s.dot(x, y, P[Math.floor(clamp01(v) * 6.9)]!);
      }
    for (const wx of [52, 268]) {
      // pointed window with the moon behind it
      s.part(
        [wx - 15, 64, wx - 15, 22, wx - 8, 8, wx, 1, wx + 8, 8, wx + 15, 22, wx + 15, 64],
        ['#281b31', '#462c3a', '#7e5544'],
        { hard: true },
      );
      s.part(
        [wx - 12, 62, wx - 12, 23, wx - 6, 11, wx, 5, wx + 6, 11, wx + 12, 23, wx + 12, 62],
        ['#0d1129', '#172046', '#22366b'],
        { hard: true, light: [0, -1] },
      );
      if (wx > 160)
        for (let j = -7; j <= 7; j++)
          for (let i = -7; i <= 7; i++)
            if (i * i + j * j < 50)
              s.dot(wx + i - 1, 26 + j, i * i + j * j > 34 ? '#b3aeb2' : '#f7f2e4');
      for (let i = 0; i < 9; i++)
        s.dot(wx - 10 + hash(i, wx) * 20, 12 + hash(wx, i) * 48, '#8cc4ea');
      for (let d = -12; d <= 12; d += 8) s.line([wx + d, 10 + Math.abs(d), wx + d, 62], '#07040f');
      for (let y = 22; y < 62; y += 10) s.line([wx - 12, y, wx + 12, y], '#07040f');
    }
    s.into(c);
  });
const roundTable = () =>
  once('roundTable', W, 60, (c) => {
    const s = new Sculpt(W, 60);
    for (let y = 0; y < 60; y++)
      for (let x = 0; x < W; x++) {
        const e = Math.hypot((x - 160) / 176, (y - 52) / 48);
        if (e > 1) continue;
        const a = Math.atan2((y - 52) / 48, (x - 160) / 176);
        const grain = noise(a * 26, e * 3) * 0.3 + noise(a * 90, e * 9) * 0.16;
        const ring = Math.abs(e - 0.9) < 0.018 || Math.abs(e - 0.58) < 0.014;
        const wedge = Math.abs(((a * 16) / Math.PI) % 2) < 0.07;
        const v = clamp01(
          0.86 -
            Math.abs(x - 160) / 300 +
            grain -
            0.3 -
            (e > 0.965 ? 0.35 : 0) -
            (wedge && e > 0.58 && e < 0.9 ? 0.2 : 0),
        );
        s.dot(
          x,
          y,
          ring
            ? '#cb9b54'
            : ['#281b31', '#462c3a', '#56383e', '#6e463b', '#875b40', '#a9794e'][
                Math.floor(v * 5.9)
              ]!,
        );
      }
    s.into(c);
  });

function candle(c: Ctx, x: number, y: number, h: number, t: number, seed: number) {
  px(c, x - 2, y - h, 4, h, '#be9668');
  px(c, x - 2, y - h, 1, h, '#fbe08f');
  px(c, x + 1, y - h, 1, h, '#7e5544');
  px(c, x - 3, y - h + 2, 1, 4 + (seed % 4), '#d7bb88');
  px(c, x - 4, y, 8, 1, '#a9794e');
  px(c, x, y - h - 1, 1, 1, '#281b31');
  glow(c, x, y - h - 4, 24 + noise(t * 9, seed) * 7, '#df963d', 0.32);
  flame(c, x, y - h, 2.4, 11, t + seed, CFIRE);
}

/** What the candles throw on the wall. Two of the shadows have horns. */
function shadows(c: Ctx, t: number) {
  SEATS.forEach((seat, i) => {
    const art = seatArt(i, 'shadow');
    const sw = Math.round(art.width * 1.28);
    const sway = Math.sin(t * 1.3 + i) * 1.2;
    const x = Math.round(seat.x + art.width / 2 - sw / 2 + (seat.x - 140) * 0.12 + sway);
    const y = seat.y - 24;
    c.save();
    c.globalAlpha = 0.66;
    c.drawImage(art, 0, 0, art.width, 46, x, y, sw, 59);
    if (seat.traitor) {
      const hx = x + sw / 2 + (seat.flip ? 1 : -1);
      c.fillStyle = '#04010b';
      c.beginPath();
      for (const d of [-1, 1]) {
        c.moveTo(hx + d * 5, y + 3);
        c.quadraticCurveTo(hx + d * 20, y + 2, hx + d * 16, y - 15);
        c.quadraticCurveTo(hx + d * 12, y - 4, hx + d * 2, y);
      }
      c.fill();
    }
    c.restore();
  });
}

const masks: Scene = ({ c, t }) => {
  c.drawImage(hall(), 0, 0);
  shadows(c, t);
  for (const x of [108, 212]) {
    // banners between the seats
    px(c, x - 6, 0, 12, 34, '#22366b');
    px(c, x - 6, 0, 2, 34, '#335795');
    px(c, x - 1, 8, 2, 18, '#eec967');
    px(c, x - 4, 21, 8, 2, '#eec967');
    for (let i = 0; i < 12; i++) {
      const hem = 5 - Math.abs(i - 5.5) * 0.8 + Math.sin(t * 1.5 + x + i) * 0.7;
      px(c, x - 6 + i, 34, 1, Math.round(hem), '#22366b');
    }
  }
  SEATS.forEach((seat, i) => {
    const art = seatArt(i);
    const up = Math.sin(t * 1.6 + i * 1.7) > 0.3 ? 1 : 0;
    const left = seat.x + art.width / 2 - 17;
    // high-backed chair
    px(c, left, seat.y + 8, 34, 60, '#19162d');
    px(c, left, seat.y + 8, 34, 1, '#7e5544');
    px(c, left, seat.y + 8, 1, 60, '#56383e');
    px(c, left + 33, seat.y + 8, 1, 60, '#56383e');
    c.drawImage(art, seat.x, seat.y - up);
    if (blinkAt(t, 3.1 + i * 0.6, i))
      for (const [ex, ey] of seatEyes(i)) px(c, seat.x + ex, seat.y + ey - up, 2, 1, '#a9794e');
  });
  c.drawImage(roundTable(), 0, 82);
  SEATS.forEach((seat, i) =>
    c.drawImage(goblet(), seat.x + (seat.flip ? 34 : 4), 92 + Math.abs(i - 2) * 3),
  );
  // bread, a letter and a dagger somebody left out
  px(c, 180, 116, 26, 9, '#d7bb88');
  px(c, 182, 118, 20, 1, '#a9794e');
  px(c, 184, 121, 14, 1, '#a9794e');
  px(c, 120, 118, 12, 5, '#a9794e');
  px(c, 121, 117, 10, 2, '#cb9b54');
  c.drawImage(dagger(), 0, 0, 96, 24, 74, 120, 36, 9);
  glow(c, 160, 84, 126 + noise(t * 5, 7) * 10, '#7e5544', 0.42);
  candle(c, 142, 112, 16, t, 1);
  candle(c, 160, 108, 24, t, 2);
  candle(c, 178, 112, 13, t, 3);
  vignette(c, 0.7);
};

/* ═════════════ 4 · The last wizard ═════════════ */

const study = () =>
  once('study', W, H, (c) => {
    const s = new Sculpt(W, H);
    const P: Ramp = ['#07040f', '#100d20', '#172046', '#26173f', '#32223c', '#3b2b45', '#56383e'];
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) {
        const row = Math.floor(y / 11);
        const bx = (x + (row % 2) * 13) % 26;
        const l = Math.max(0, 1 - Math.hypot(x - 150, y - 50) / 170);
        s.dot(
          x,
          y,
          P[
            Math.floor(
              clamp01(
                l * 0.72 +
                  (noise(x * 0.2, y * 0.2) - 0.5) * 0.25 -
                  (bx === 0 || y % 11 === 0 ? 0.2 : 0),
              ) * 6.9,
            )
          ]!,
        );
      }
    // round window, full moon
    for (let j = -38; j <= 38; j++)
      for (let i = -38; i <= 38; i++) {
        const r = Math.hypot(i, j);
        if (r > 38) continue;
        const x = 160 + i;
        const y = 42 + j;
        if (r > 34) s.dot(x, y, i + j < 0 ? '#7e5544' : '#462c3a');
        else {
          const m = Math.hypot(i - 9, j + 5);
          s.dot(
            x,
            y,
            m < 19
              ? noise(i * 0.22 + 4, j * 0.22) > 0.62
                ? '#b3aeb2'
                : m > 17
                  ? '#b3aeb2'
                  : '#f7f2e4'
              : m < 24
                ? '#335795'
                : hash(i, j) > 0.985
                  ? '#f7f2e4'
                  : j > 8
                    ? '#22366b'
                    : '#172046',
          );
        }
      }
    // shelves of books and jars
    for (const [x0, x1] of [
      [0, 92],
      [232, 320],
    ] as const)
      for (let y = 4; y < 124; y += 26) {
        s.rect(x0, y, x1 - x0, 24, '#0b0817');
        let x = x0 + 2;
        let n = 0;
        while (x < x1 - 6) {
          const k = hash(x, y);
          const w = 3 + Math.floor(k * 4);
          const h = 12 + Math.floor(hash(y, x) * 9);
          const cols = [
            ['#7f1d2d', '#4f1224'],
            ['#335795', '#22366b'],
            ['#a9794e', '#6e463b'],
            ['#653a94', '#412562'],
            ['#5c3937', '#462c3a'],
          ][Math.floor(hash(x, y + 1) * 5)]!;
          if (n % 7 === 4) {
            s.part(
              [x, y + 23, x, y + 14, x + 3, y + 11, x + 7, y + 11, x + 10, y + 14, x + 10, y + 23],
              n % 2 ? BLUE : VIOLET,
              { hard: true, bias: 0.05 },
            );
            s.rect(x + 3, y + 9, 5, 2, '#a9794e');
            x += 13;
          } else {
            s.rect(x, y + 23 - h, w, h, cols[1]!)
              .rect(x, y + 23 - h, 1, h, cols[0]!)
              .rect(x, y + 25 - h, w, 1, '#a9794e')
              .rect(x, y + 20, w, 1, '#a9794e');
            x += w + (k > 0.8 ? 2 : 0);
          }
          n++;
        }
        s.rect(x0, y + 23, x1 - x0, 3, '#56383e').rect(x0, y + 23, x1 - x0, 1, '#875b40');
      }
    // a hanging skull and charts
    s.line([112, 0, 112, 22], '#a9794e').stamp(
      109,
      22,
      ['.ooooo.', 'ooooooo', 'okkokko', 'okkokko', 'ooooooo', '.okoko.'],
      { o: '#b3aeb2', k: '#07040f' },
    );
    s.line([208, 0, 208, 14], '#a9794e');
    for (let a = 0; a < 40; a++)
      s.dot(208 + Math.cos(a / 6.4) * 10, 24 + Math.sin(a / 6.4) * 10, '#eec967')
        .dot(208 + Math.cos(a / 6.4) * 10, 24 + Math.sin(a / 6.4) * 4, '#a9794e')
        .dot(208 + Math.cos(a / 6.4) * 4, 24 + Math.sin(a / 6.4) * 10, '#a9794e');
    s.rect(207, 23, 3, 3, '#fbe08f');
    s.into(c);
  });
/** The crystal: `who` fades in inside it. */
function crystal(c: Ctx, x: number, y: number, r: number, t: number, show: (c: Ctx) => void) {
  c.save();
  c.beginPath();
  c.arc(x, y, r, 0, 7);
  c.clip();
  px(c, x - r, y - r, r * 2, r * 2, '#150d26');
  glow(c, x, y + 4, r * 1.3, '#412562', 0.9);
  c.translate(Math.round(x), Math.round(y));
  show(c);
  c.translate(-Math.round(x), -Math.round(y));
  for (let i = 0; i < 14; i++)
    glow(
      c,
      x + Math.cos(t * 0.7 + i * 1.9) * r * 0.9,
      y + Math.sin(t * 0.9 + i * 2.3) * r * 0.9,
      r * 0.5,
      i % 2 ? '#412562' : '#22366b',
      0.55,
    );
  c.restore();
  c.strokeStyle = '#8cc4ea';
  c.lineWidth = 1;
  c.beginPath();
  c.arc(x, y, r, 0, 7);
  c.stroke();
  c.strokeStyle = '#335795';
  c.beginPath();
  c.arc(x, y, r + 1, 0.2, 2.6);
  c.stroke();
  px(c, x - r * 0.55, y - r * 0.6, 5, 2, '#dff4fb');
  px(c, x - r * 0.68, y - r * 0.42, 2, 4, '#dff4fb');
  // claw foot
  px(c, x - r * 0.6, y + r - 1, r * 1.2, 3, '#cb9b54');
  px(c, x - r * 0.8, y + r + 2, r * 1.6, 3, '#7e5544');
  px(c, x - r * 0.8, y + r + 2, r * 1.6, 1, '#eec967');
}

const wizard: Scene = ({ c, t }) => {
  c.drawImage(study(), 0, 0);
  // moonlight through the window, with dust in it
  c.save();
  c.globalCompositeOperation = 'lighter';
  c.globalAlpha = 0.16;
  c.fillStyle = '#4f86c4';
  c.beginPath();
  c.moveTo(130, 60);
  c.lineTo(190, 60);
  c.lineTo(290, H);
  c.lineTo(90, H);
  c.fill();
  c.restore();
  c.drawImage(raven(false), 182, 66);
  sparks(c, t, 22, [60, 10, 200, 120], ['#56506a', '#8cc4ea', '#dff4fb'], 4);
  candle(c, 40, 53, 9, t, 40);
  candle(c, 284, 79, 12, t, 284);
  const mx = 62;
  const my = 6 + (Math.sin(t * 1.2) > 0 ? 1 : 0);
  c.drawImage(staff(), mx - 6, 3);
  const orb = 0.75 + 0.2 * Math.sin(t * 1.6);
  glow(c, mx + 11, 19, 52, '#4f86c4', 0.8 * orb);
  glow(c, mx + 11, 19, 16, '#dff4fb', 0.7 * orb);
  c.drawImage(merlin(), mx, my);
  c.drawImage(fist(), mx - 4, 84);
  // now and then he glances at the crystal
  const look = t % 6 > 3.6 ? 2 : 0;
  for (const ex of [64, 86]) {
    if (blinkAt(t, 3.7)) {
      px(c, mx + ex - 3, my + 59, 7, 1, '#6e463b');
      continue;
    }
    glow(c, mx + ex, my + 58, 9, '#4f86c4', 0.6);
    px(c, mx + ex - 3, my + 57, 7, 3, '#dff4fb');
    px(c, mx + ex - 1 + look, my + 57, 3, 3, '#335795');
    px(c, mx + ex + look, my + 57, 1, 2, '#04010b');
  }
  // Morgana, faint in the smoke of the crystal
  crystal(c, 226, 98, 27, t * 0.6, (o) => {
    o.globalAlpha = 0.6 + 0.2 * Math.sin(t * 0.7);
    o.drawImage(morgana(), -40, -42);
    o.globalAlpha = 1;
  });
  glow(c, 226, 98, 50, '#653a94', 0.4);
  vignette(c, 0.7);
};

/* ═════════════ 5 · Five quests ═════════════ */

const HILL_Y = 50;

/** The castle alone, in moonlight. */
const keep = () =>
  once('keep', 100, 70, (c) => {
    c.drawImage(wall(), 26, 0, 96, 66, 2, 0, 96, 66);
    const img = c.getImageData(0, 0, 100, 70);
    const to: Ramp = ['#07040f', '#141325', '#26173f', '#32223c', '#4f4a64', '#5f6981'];
    for (let i = 0; i < img.data.length; i += 4) {
      if (!img.data[i + 3]) continue;
      const v = (img.data[i]! + img.data[i + 1]! + img.data[i + 2]!) / 640;
      const h = to[Math.floor(clamp01(v) * 5.9)]!;
      img.data.set(
        [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5), 16)],
        i,
      );
    }
    c.putImageData(img, 0, 0);
  });

const land = () =>
  once('land', W, H, (c) => {
    const s = new Sculpt(W, H);
    const P: Ramp = ['#04010b', '#07040f', '#100d20', '#19162d', '#281b31', '#32223c'];
    for (let x = 0; x < W; x++) {
      const d = Math.abs(x - 160);
      const top = 57 + HILL_Y + Math.max(0, d - 40) ** 0.92 * 0.34 + fbm(x * 0.05, 3) * 6;
      for (let y = Math.round(top); y < H; y++) {
        const road = Math.abs(x - 160 - Math.sin((y - top) * 0.16) * 14) < 2 + (y - top) * 0.14;
        const rough = (fbm(x * 0.07 + y * 0.05, y * 0.12) - 0.5) * 0.9;
        const v = 0.72 - (y - top) / 60 + rough + (road ? 0.35 : 0) - (x < 160 ? 0.1 : 0);
        s.dot(x, y, P[Math.floor(clamp01(v) * 5.9)]!);
      }
    }
    for (let i = 0; i < 44; i++) {
      const x = hash(i, 1) * W;
      if (Math.abs(x - 160) < 56) continue;
      const y = 120 + hash(i, 2) * 14;
      const h = 9 + hash(i, 3) * 9;
      for (let j = 0; j < h; j++) {
        const w = Math.floor((j / h) * 4) + (j % 3 === 0 ? -1 : 0);
        s.rect(x - w, y - h + j, w * 2 + 1, 1, j % 3 ? P[1]! : P[0]!);
      }
    }
    s.into(c);
  });

const quests: Scene = ({ c, t }) => {
  c.drawImage(sky('night'), 0, -104);
  drift(c, clouds('night', ['#07040f', '#100d20', '#32223c'], 0.69), t * 3, 10);
  c.drawImage(ridge('night', 14, 60, 40, '#100d20', '#19162d'), -14, 66);
  const [x, y] = [110, HILL_Y];
  const cloth: Ramp = ['#26173f', '#412562', '#653a94', '#9557cf'];
  flag(c, x + 53, y + 1, 23, 6, t, cloth);
  flag(c, x + 27, y + 16, 15, 4, t + 1, cloth);
  flag(c, x + 79, y + 20, 18, 5, t + 2, cloth);
  glow(c, 160, 84, 100, '#335795', 0.6);
  glow(c, 236, 76, 44, '#8cc4ea', 0.45);
  for (let j = -9; j <= 9; j++) {
    const half = Math.round(Math.sqrt(90 - j * j));
    px(c, 236 - half, 76 + j, half * 2, 1, j > 3 ? '#b3aeb2' : '#f7f2e4');
  }
  c.drawImage(keep(), x, y);
  for (const [wx, wy] of [
    [36, 44],
    [54, 29],
    [50, 42],
    [27, 37],
    [78, 40],
    [75, 51],
    [64, 48],
    [24, 47],
    [43, 47],
  ] as const)
    if (hash(wx, Math.floor(t * 0.3 + hash(wx) * 9)) > 0.2) {
      glow(c, x + wx, y + wy, 6, '#df963d', 0.6);
      px(c, x + wx, y + wy, 1, 2, '#fbe08f');
    }
  c.drawImage(land(), 0, 0);
  mist(c, t, 104, 34, '#32223c', 0.5);
  // five shields, one for each quest, turning a little on their chains
  for (let i = 0; i < 5; i++) {
    const sx = 64 + i * 38;
    const sy = Math.round(6 + Math.sin(t * 1.1 + i * 1.2) * 1.2);
    px(c, sx + 7, 0, 1, sy + 6, '#4f4a64');
    px(c, sx + 32, 0, 1, sy + 6, '#4f4a64');
    c.drawImage(shield(), sx, sy);
  }
  sparks(c, t, 14, [60, 60, 200, 70], ['#56506a', '#a9794e', '#eec967'], 4);
  vignette(c, 0.5);
};

/* ═════════════ 6 · Trust no one ═════════════ */

const PLAYERS: readonly { x: number; y: number; side: -1 | 1; d: -1 | 0 | 1 }[] = [
  { x: 2, y: 34, side: 1, d: 1 },
  { x: 58, y: 20, side: 1, d: 1 },
  { x: 102, y: 10, side: 1, d: 0 },
  { x: 156, y: 10, side: -1, d: 0 },
  { x: 200, y: 20, side: -1, d: -1 },
  { x: 256, y: 34, side: -1, d: -1 },
];
const card = () =>
  once('card', 24, 34, (c) => {
    const s = new Sculpt(24, 34);
    s.rect(0, 0, 24, 34, '#04010b').rect(1, 1, 22, 32, '#cb9b54').rect(2, 2, 20, 30, '#4f1224');
    for (let y = 2; y < 32; y++)
      for (let x = 2; x < 22; x++)
        if ((x + y) % 6 === 0 || (x - y + 60) % 6 === 0) s.dot(x, y, '#7f1d2d');
    // a sword standing in a ring of gold
    for (let a = 0; a < 60; a++)
      s.dot(
        11.5 + Math.cos(a / 9.55) * 8,
        16.5 + Math.sin(a / 9.55) * 8,
        a > 30 ? '#eec967' : '#a9794e',
      );
    s.rect(10, 8, 4, 14, '#2b0b1a')
      .rect(11, 6, 1, 15, '#fbe08f')
      .rect(12, 6, 1, 15, '#cb9b54')
      .rect(8, 21, 8, 1, '#eec967')
      .rect(11, 22, 2, 4, '#a9794e')
      .rect(11, 26, 2, 1, '#eec967');
    for (const [x, y] of [
      [3, 3],
      [19, 3],
      [3, 29],
      [19, 29],
    ] as const)
      s.rect(x, y, 2, 2, '#eec967');
    s.into(c);
  });

const trust: Scene = ({ c, t }) => {
  px(c, 0, 0, W, H, '#07040f');
  glow(c, 160, 70, 170, '#56383e', 0.55);
  mist(c, t, 0, 90, '#32223c', 0.5);
  PLAYERS.forEach((p, i) => {
    const up = Math.sin(t * 1.4 + i * 1.9) > 0.2 ? 1 : 0;
    c.drawImage(hooded(i, p.side), p.x, p.y - up);
    const ex = p.x + 32;
    const ey = p.y + 35 - up;
    // sidelong glances at the neighbours, and sometimes at you
    const phase = Math.floor(t * 0.5 + i * 0.7) % 4;
    const look = phase === 0 ? -1 : phase === 2 ? 1 : 0;
    for (const d of [-6, 6]) {
      if (blinkAt(t, 2.7 + i * 0.45, i)) {
        px(c, ex + d - 2, ey, 5, 1, '#56383e');
        continue;
      }
      glow(c, ex + d, ey, 7, '#a9794e', 0.45);
      px(c, ex + d - 2, ey - 1, 5, 3, '#f7f2e4');
      px(c, ex + d - 1 + look, ey - 1, 2, 3, '#281b31');
    }
  });
  c.drawImage(roundTable(), 0, 82);
  for (const [x, y] of [
    [70, 98],
    [104, 94],
    [206, 94],
    [240, 98],
  ] as const)
    c.drawImage(card(), x - 9, y, 20, 9);
  glow(c, 160, 74, 120 + noise(t * 8, 2) * 12, '#7e5544', 0.42);
  candle(c, 160, 104, 20, t, 2);
  c.drawImage(raven(false), 198, 82);
  vignette(c, 0.75);
};

export const SCENES: Record<string, { title: string; draw: Scene }> = {
  'prologue-1': { title: 'Long ago…', draw: longAgo },
  'prologue-2': { title: 'The whispers', draw: whispers },
  'prologue-3': { title: 'Masks', draw: masks },
  'prologue-merlin': { title: 'The last wizard', draw: wizard },
  'prologue-4': { title: 'Five quests', draw: quests },
  'prologue-5': { title: 'Trust no one', draw: trust },
};
