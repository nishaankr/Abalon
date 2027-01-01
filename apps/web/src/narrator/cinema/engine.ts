/**
 * A tiny retro film engine. Scenes paint in full colour on a 320×136 canvas; every frame is
 * then squeezed into one fixed palette with ordered dithering, which is what makes glows,
 * smoke and hand-placed pixels look as if they came from the same old cartridge.
 */
export const W = 320;
export const H = 136;
export type Ctx = CanvasRenderingContext2D;
export type Ramp = readonly string[];

/* ───────────── Palette ───────────── */
export const GOLD: Ramp = [
  '#281b31',
  '#462c3a',
  '#6e463b',
  '#a9794e',
  '#cb9b54',
  '#eec967',
  '#fbe08f',
];
export const SKIN: Ramp = ['#462c3a', '#6e463b', '#a9794e', '#be9668', '#dcb266', '#fbe08f'];
export const STEEL: Ramp = [
  '#141325',
  '#32223c',
  '#4f4a64',
  '#5f6981',
  '#638bab',
  '#93b4c4',
  '#d9e6e0',
];
export const ROCK: Ramp = [
  '#0b0817',
  '#141325',
  '#19162d',
  '#281b31',
  '#32223c',
  '#3b2b45',
  '#4e3749',
];
export const STONE: Ramp = ['#19162d', '#32223c', '#462c3a', '#5c3937', '#7e5544', '#a9794e'];
export const BLOOD: Ramp = ['#14060f', '#2b0b1a', '#4f1224', '#7f1d2d', '#b32f35', '#e2503f'];
export const VIOLET: Ramp = [
  '#150d26',
  '#26173f',
  '#412562',
  '#653a94',
  '#9557cf',
  '#c77dff',
  '#ecc8ff',
];
export const BLUE: Ramp = [
  '#0d1129',
  '#172046',
  '#22366b',
  '#335795',
  '#4f86c4',
  '#8cc4ea',
  '#dff4fb',
];
export const PALE: Ramp = ['#2f2740', '#56506a', '#847f92', '#b3aeb2', '#dcd6cc', '#f7f2e4'];
export const NIGHT: Ramp = ['#04010b', '#07040f', '#0b0817', '#100d20', '#19162d', '#281b31'];
export const FIRE: Ramp = ['#7f1d2d', '#c8472e', '#df963d', '#eec967', '#fbe08f', '#fff6d2'];
const EXTRA = [
  '#56383e',
  '#875b40',
  '#938e86',
  '#d7bb88',
  '#ff3b30',
  '#ff8a6a',
  '#a04a52',
  '#7a3554',
  '#d0705a',
];

const rgb = (h: string): [number, number, number] => [
  parseInt(h.slice(1, 3), 16),
  parseInt(h.slice(3, 5), 16),
  parseInt(h.slice(5, 7), 16),
];
const PALETTE = [
  ...new Set(
    [GOLD, SKIN, STEEL, ROCK, STONE, BLOOD, VIOLET, BLUE, PALE, NIGHT, FIRE, EXTRA].flat(),
  ),
].map(rgb);
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v - 7.5) / 16);

let lut: Uint8Array | null = null;
function table(): Uint8Array {
  if (lut) return lut;
  lut = new Uint8Array(32768);
  for (let i = 0; i < 32768; i++) {
    const r = ((i >> 10) << 3) + 4;
    const g = (((i >> 5) & 31) << 3) + 4;
    const b = ((i & 31) << 3) + 4;
    let best = 1e9;
    PALETTE.forEach((p, k) => {
      const d = 3 * (p[0] - r) ** 2 + 5 * (p[1] - g) ** 2 + 2 * (p[2] - b) ** 2;
      if (d < best) {
        best = d;
        lut![i] = k;
      }
    });
  }
  return lut;
}

/** Snaps the whole picture to the palette. Flat palette colours stay flat; the rest dithers. */
export function quantise(c: Ctx): void {
  const img = c.getImageData(0, 0, W, H);
  const d = img.data;
  const t = table();
  const clamp = (v: number) => (v < 0 ? 0 : v > 255 ? 255 : v);
  for (let y = 0, o = 0; y < H; y++)
    for (let x = 0; x < W; x++, o += 4) {
      const r = d[o]!;
      const g = d[o + 1]!;
      const b = d[o + 2]!;
      let p = PALETTE[t[((r >> 3) << 10) | ((g >> 3) << 5) | (b >> 3)]!]!;
      if (Math.abs(p[0] - r) + Math.abs(p[1] - g) + Math.abs(p[2] - b) > 9) {
        const k = BAYER[((y & 3) << 2) | (x & 3)]! * (14 + (r + g + b) * 0.045);
        p =
          PALETTE[
            t[((clamp(r + k) >> 3) << 10) | ((clamp(g + k) >> 3) << 5) | (clamp(b + k) >> 3)]!
          ]!;
      }
      d[o] = p[0];
      d[o + 1] = p[1];
      d[o + 2] = p[2];
      d[o + 3] = 255;
    }
  c.putImageData(img, 0, 0);
}

/* ───────────── Numbers ───────────── */
export const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
export const mix = (a: number, b: number, k: number) => a + (b - a) * k;
/** Eased 0→1 as `v` goes from `a` to `b`. */
export const ease = (v: number, a: number, b: number) => {
  const k = clamp01((v - a) / (b - a));
  return k * k * (3 - 2 * k);
};
/** Stable pseudo-random 0..1 (looks only, never game rules). */
export const hash = (x: number, y = 0) => {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
};
export function noise(x: number, y: number): number {
  const i = Math.floor(x);
  const j = Math.floor(y);
  const u = x - i;
  const v = y - j;
  const a = u * u * (3 - 2 * u);
  const b = v * v * (3 - 2 * v);
  return mix(mix(hash(i, j), hash(i + 1, j), a), mix(hash(i, j + 1), hash(i + 1, j + 1), a), b);
}
export const fbm = (x: number, y: number) =>
  noise(x, y) * 0.55 + noise(x * 2.1, y * 2.1) * 0.3 + noise(x * 4.3, y * 4.3) * 0.15;

/* ───────────── Canvases ───────────── */
export function canvas(w: number, h: number): [HTMLCanvasElement, Ctx] {
  const el = document.createElement('canvas');
  el.width = w;
  el.height = h;
  const c = el.getContext('2d', { willReadFrequently: true })!;
  c.imageSmoothingEnabled = false;
  return [el, c];
}
const kept = new Map<string, HTMLCanvasElement>();
/** Draws something once and keeps it. */
export function once(key: string, w: number, h: number, draw: (c: Ctx) => void): HTMLCanvasElement {
  let el = kept.get(key);
  if (!el) {
    const [made, c] = canvas(w, h);
    draw(c);
    kept.set(key, made);
    el = made;
  }
  return el;
}

/* ───────────── Sculpting ───────────── */
interface PartOpts {
  /** Direction the light comes from. */
  light?: readonly [number, number];
  /** Straight edges instead of curves. */
  hard?: boolean;
  /** Brighter or darker overall. */
  bias?: number;
  gain?: number;
  /** Folds or strands: [strength, x frequency, y frequency]. */
  folds?: readonly [number, number, number];
  rough?: number;
}

function curve(p: readonly number[]): number[] {
  const n = p.length / 2;
  const out: number[] = [];
  for (let i = 0; i < n; i++) {
    const g = (k: number, a: number) => p[((i + k + n) % n) * 2 + a]!;
    for (let s = 0; s < 6; s++) {
      const t = s / 6;
      for (const a of [0, 1]) {
        const [p0, p1, p2, p3] = [g(-1, a), g(0, a), g(1, a), g(2, a)];
        out.push(
          0.5 *
            (2 * p1 +
              (p2 - p0) * t +
              (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t +
              (3 * p1 - p0 - 3 * p2 + p3) * t * t * t),
        );
      }
    }
  }
  return out;
}

/** A figure built from shaded parts: each shape is lit across its own thickness. */
export class Sculpt {
  readonly d: Uint8ClampedArray;
  constructor(
    readonly w: number,
    readonly h: number,
  ) {
    this.d = new Uint8ClampedArray(w * h * 4);
  }
  dot(x: number, y: number, col: string): this {
    x = Math.round(x);
    y = Math.round(y);
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return this;
    this.d.set([...rgb(col), 255], (y * this.w + x) * 4);
    return this;
  }
  rect(x: number, y: number, w: number, h: number, col: string): this {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.dot(x + i, y + j, col);
    return this;
  }
  line(pts: readonly number[], col: string): this {
    for (let i = 0; i + 3 < pts.length; i += 2) {
      const [x0, y0, x1, y1] = [pts[i]!, pts[i + 1]!, pts[i + 2]!, pts[i + 3]!];
      const n = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))));
      for (let k = 0; k <= n; k++) this.dot(mix(x0, x1, k / n), mix(y0, y1, k / n), col);
    }
    return this;
  }
  /** `map` lists rows of letters; `key` gives their colours. */
  stamp(x: number, y: number, map: readonly string[], key: Record<string, string>): this {
    map.forEach((row, j) =>
      [...row].forEach((ch, i) => {
        const col = key[ch];
        if (col) this.dot(x + i, y + j, col);
      }),
    );
    return this;
  }
  part(pts: readonly number[], ramp: Ramp, o: PartOpts = {}): this {
    const p = o.hard ? [...pts] : curve(pts);
    const { w, h } = this;
    const mask = new Uint8Array(w * h);
    let y0 = h;
    let y1 = 0;
    for (let i = 1; i < p.length; i += 2) {
      y0 = Math.min(y0, Math.floor(p[i]!));
      y1 = Math.max(y1, Math.ceil(p[i]!));
    }
    y0 = Math.max(0, y0);
    y1 = Math.min(h - 1, y1);
    for (let y = y0; y <= y1; y++) {
      const xs: number[] = [];
      for (let i = 0; i < p.length; i += 2) {
        const j = (i + 2) % p.length;
        const [ax, ay, bx, by] = [p[i]!, p[i + 1]!, p[j]!, p[j + 1]!];
        const yy = y + 0.5;
        if (ay <= yy !== by <= yy) xs.push(ax + ((yy - ay) * (bx - ax)) / (by - ay));
      }
      xs.sort((a, b) => a - b);
      for (let k = 0; k + 1 < xs.length; k += 2)
        for (let x = Math.max(0, Math.round(xs[k]!)); x < Math.min(w, Math.round(xs[k + 1]!)); x++)
          mask[y * w + x] = 1;
    }
    const [lx, ly] = o.light ?? [-0.7, -0.7];
    const run = (x: number, y: number, dx: number, dy: number) => {
      let n = 0;
      while (n < 40) {
        const i = Math.round(x + dx * (n + 1));
        const j = Math.round(y + dy * (n + 1));
        if (i < 0 || j < 0 || i >= w || j >= h || !mask[j * w + i]) break;
        n++;
      }
      return n;
    };
    for (let y = y0; y <= y1; y++)
      for (let x = 0; x < w; x++) {
        if (!mask[y * w + x]) continue;
        const a = run(x, y, lx, ly);
        const b = run(x, y, -lx, -ly);
        let v = (b + 0.5) / (a + b + 1);
        v = (v - 0.5) * (o.gain ?? 1) + 0.5 + (o.bias ?? 0);
        if (o.folds) {
          const [s, fx, fy] = o.folds;
          v += s * Math.sin(x * fx + y * fy + noise(x * 0.15, y * 0.08) * 5);
        }
        v += (hash(x, y) - 0.5) * (o.rough ?? 0.08);
        this.dot(x, y, ramp[Math.floor(clamp01(v) * (ramp.length - 0.01))]!);
      }
    return this;
  }
  outline(col = '#04010b'): this {
    const { w, h } = this;
    const edge: number[] = [];
    const solid = (x: number, y: number) =>
      x >= 0 && y >= 0 && x < w && y < h && this.d[(y * w + x) * 4 + 3]! > 0;
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++)
        if (
          !solid(x, y) &&
          (solid(x - 1, y) || solid(x + 1, y) || solid(x, y - 1) || solid(x, y + 1))
        )
          edge.push(x, y);
    for (let i = 0; i < edge.length; i += 2) this.dot(edge[i]!, edge[i + 1]!, col);
    return this;
  }
  /** Coloured light catching the edge that faces (dx, dy). */
  rim(dx: number, dy: number, col: string, until = this.h): this {
    const { w, h } = this;
    const hit: number[] = [];
    for (let y = 0; y < Math.min(h, until); y++)
      for (let x = 0; x < w; x++) {
        if (!this.d[(y * w + x) * 4 + 3]) continue;
        const i = x + dx;
        const j = y + dy;
        if (i >= 0 && j >= 0 && i < w && j < h && !this.d[(j * w + i) * 4 + 3]) hit.push(x, y);
      }
    for (let i = 0; i < hit.length; i += 2) this.dot(hit[i]!, hit[i + 1]!, col);
    return this;
  }
  into(c: Ctx): void {
    c.putImageData(new ImageData(new Uint8ClampedArray(this.d), this.w, this.h), 0, 0);
  }
}
export const sculpt = (key: string, w: number, h: number, draw: (s: Sculpt) => void) =>
  once(key, w, h, (c) => {
    const s = new Sculpt(w, h);
    draw(s);
    s.into(c);
  });

/* ───────────── Light, fire and air ───────────── */
export function glow(c: Ctx, x: number, y: number, r: number, col: string, a = 1): void {
  if (a <= 0 || r <= 0) return;
  const [R, G, B] = rgb(col);
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, `rgba(${R},${G},${B},${a})`);
  g.addColorStop(0.4, `rgba(${R},${G},${B},${a * 0.4})`);
  g.addColorStop(1, `rgba(${R},${G},${B},0)`);
  c.save();
  c.globalCompositeOperation = 'lighter';
  c.fillStyle = g;
  c.fillRect(x - r, y - r, r * 2, r * 2);
  c.restore();
}
/** Darkens or tints everything painted so far. */
export function tint(
  c: Ctx,
  col: string,
  a: number,
  mode: GlobalCompositeOperation = 'multiply',
): void {
  if (a <= 0) return;
  c.save();
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.globalAlpha = clamp01(a);
  c.globalCompositeOperation = mode;
  c.fillStyle = col;
  c.fillRect(0, 0, W, H);
  c.restore();
}
export function vignette(c: Ctx, a = 0.75): void {
  const g = c.createRadialGradient(W / 2, H / 2, 60, W / 2, H / 2, 185);
  g.addColorStop(0, 'rgba(4,1,11,0)');
  g.addColorStop(1, `rgba(4,1,11,${a})`);
  c.fillStyle = g;
  c.fillRect(0, 0, W, H);
}
export function flame(
  c: Ctx,
  x: number,
  y: number,
  w: number,
  h: number,
  t: number,
  ramp: Ramp = FIRE,
): void {
  const f = Math.floor(t * 12);
  for (let layer = 0; layer < 4; layer++) {
    const lw = w * [1, 0.86, 0.62, 0.36][layer]!;
    const lh = h * [1, 0.86, 0.6, 0.34][layer]!;
    c.fillStyle = ramp[layer + 1]!;
    for (let i = -Math.ceil(lw); i <= lw; i++) {
      const k = 1 - (i / (lw + 0.5)) ** 2;
      if (k <= 0) continue;
      // tongues climb and break off
      const tongue = noise(i * 0.42 + x, f * 0.62) * 0.75 + noise(i * 0.9 + x, f * 0.9 + 9) * 0.4;
      const q = Math.round(lh * k * clamp01(0.12 + tongue));
      const low = Math.round((1 - k) * w * 0.35);
      if (q <= low) continue;
      c.fillRect(Math.round(x + i), y - q, 1, q - low);
      if (layer === 1 && tongue > 0.85) c.fillRect(Math.round(x + i), y - q - 3, 1, 1);
    }
  }
}
/** Drifting sparks. `dir` is -1 for rising, 1 for falling. */
export function sparks(
  c: Ctx,
  t: number,
  n: number,
  box: readonly [number, number, number, number],
  cols: Ramp,
  speed = 9,
  dir = -1,
): void {
  const [x, y, w, h] = box;
  for (let i = 0; i < n; i++) {
    const life = (t * speed * (0.6 + hash(i, 3)) + hash(i, 1) * h) % h;
    const k = life / h;
    const px = x + hash(i, 2) * w + Math.sin(t * 1.4 + i * 2) * 5;
    const py = dir < 0 ? y + h - life : y + life;
    if (hash(i, Math.floor(t * 6)) < 0.15 + k * 0.5) continue;
    c.fillStyle = cols[Math.floor((1 - k) * (cols.length - 0.01))]!;
    c.fillRect(Math.round(px), Math.round(py), hash(i, 9) > 0.85 ? 2 : 1, 1);
  }
}
/** Low rolling mist. */
export function mist(c: Ctx, t: number, y: number, h: number, col: string, a: number): void {
  const [R, G, B] = rgb(col);
  const strip = once(`mist${col}${h}`, W * 2, h, (m) => {
    const img = m.createImageData(W * 2, h);
    for (let j = 0; j < h; j++)
      for (let i = 0; i < W * 2; i++) {
        const u = (i / (W * 2)) * Math.PI * 2;
        const v =
          noise(9 + Math.cos(u) * 7, 9 + Math.sin(u) * 7 + j * 0.09) * 0.6 +
          noise(40 + Math.cos(u) * 18, 40 + Math.sin(u) * 18 + j * 0.2) * 0.4;
        img.data.set(
          [R, G, B, 255 * clamp01((v - 0.35) * 2.2) * Math.sin((Math.PI * (j + 0.5)) / h)],
          (j * W * 2 + i) * 4,
        );
      }
    m.putImageData(img, 0, 0);
  });
  const off = Math.round(t * 7) % (W * 2);
  c.save();
  c.globalAlpha = a;
  c.drawImage(strip, -off, y);
  c.drawImage(strip, W * 2 - off, y);
  c.restore();
}
